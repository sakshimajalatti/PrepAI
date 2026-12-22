"""
Generates the Grafana dashboard ConfigMap (monitoring/31-grafana-dashboard.yaml).

Dashboards are JSON, and hand-editing 600 lines of JSON is error-prone, so the
panels are described here once and the YAML is generated:

    python monitoring/dashboards/generate.py

Then `kubectl apply -f monitoring/31-grafana-dashboard.yaml` and restart
Grafana (bump config-version in 30-grafana.yaml).
"""
import json
import pathlib

PROM = {"type": "prometheus", "uid": "prometheus"}
LOKI = {"type": "loki", "uid": "loki"}
API = 'job="proprep-api"'
NON_AI = f'{API}, route!~".*/ai/.*"'
RATE = "$__rate_interval"

panels = []
_next_id = 1


def panel(kind, title, targets, x, y, w, h, unit=None, description=None, ds=PROM, **extra):
    global _next_id
    p = {
        "id": _next_id,
        "type": kind,
        "title": title,
        "datasource": ds,
        "gridPos": {"x": x, "y": y, "w": w, "h": h},
        "targets": [
            {"refId": chr(65 + i), "datasource": ds, "expr": expr, "legendFormat": legend}
            for i, (expr, legend) in enumerate(targets)
        ],
        "fieldConfig": {"defaults": {}, "overrides": []},
        "options": {},
    }
    if unit:
        p["fieldConfig"]["defaults"]["unit"] = unit
    if description:
        p["description"] = description
    if kind == "timeseries":
        p["fieldConfig"]["defaults"]["custom"] = {"fillOpacity": 10, "lineWidth": 1, "showPoints": "never"}
        p["options"] = {"legend": {"displayMode": "list", "placement": "bottom"}, "tooltip": {"mode": "multi"}}
    for k, v in extra.items():
        if k == "defaults":
            p["fieldConfig"]["defaults"].update(v)
        else:
            p[k] = v
    _next_id += 1
    panels.append(p)


def row(title, y):
    global _next_id
    panels.append({"id": _next_id, "type": "row", "title": title, "collapsed": False,
                   "gridPos": {"x": 0, "y": y, "w": 24, "h": 1}, "panels": []})
    _next_id += 1


def thresholds(*steps):
    return {"thresholds": {"mode": "absolute",
                           "steps": [{"color": c, "value": v} for v, c in steps]}}


# ---------------- Row 1: the RED summary ----------------
row("Overview (RED: Rate, Errors, Duration)", 0)
panel("stat", "Requests / s", [(f"sum(rate(http_request_duration_seconds_count{{{API}}}[{RATE}]))", "")],
      0, 1, 5, 4, unit="reqps", description="All API requests (probes and scrapes excluded).")
panel("stat", "Error rate (5xx)",
      [(f'(sum(rate(http_request_duration_seconds_count{{{API}, status_code=~"5.."}}[{RATE}])) or vector(0))'
        f" / sum(rate(http_request_duration_seconds_count{{{API}}}[{RATE}]))", "")],
      5, 1, 5, 4, unit="percentunit",
      description="Share of requests answered with a server error. 4xx are client mistakes and not counted.",
      defaults=thresholds((None, "green"), (0.01, "orange"), (0.05, "red")))
panel("stat", "p95 latency (non-AI)",
      [(f"histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{{{NON_AI}}}[{RATE}])))", "")],
      10, 1, 5, 4, unit="s", description="95% of requests are faster than this. AI routes excluded (they take seconds by design).",
      defaults=thresholds((None, "green"), (0.5, "orange"), (1, "red")))
panel("stat", "API pods up", [(f"sum(up{{{API}}})", "")], 15, 1, 4, 4,
      description="Pods Prometheus can scrape. Changes when the HPA scales.",
      defaults=thresholds((None, "red"), (1, "orange"), (2, "green")))
panel("stat", "AI circuit breaker", [("max(ai_circuit_breaker_state)", "")], 19, 1, 5, 4,
      description="closed = normal, half-open = testing Groq again, open = failing fast.",
      defaults={"mappings": [{"type": "value", "options": {
          "0": {"text": "closed", "color": "green"},
          "1": {"text": "half-open", "color": "orange"},
          "2": {"text": "open", "color": "red"}}}],
          "color": {"mode": "thresholds"}, **thresholds((None, "green"), (1, "orange"), (2, "red"))})

# ---------------- Row 2: traffic + latency ----------------
row("Traffic and latency", 5)
panel("timeseries", "Requests / s by status",
      [(f"sum by (status_code) (rate(http_request_duration_seconds_count{{{API}}}[{RATE}]))", "{{status_code}}")],
      0, 6, 12, 8, unit="reqps")
panel("timeseries", "Latency percentiles (non-AI)",
      [(f"histogram_quantile({q}, sum by (le) (rate(http_request_duration_seconds_bucket{{{NON_AI}}}[{RATE}])))", f"p{int(q*100)}")
       for q in (0.5, 0.95, 0.99)],
      12, 6, 12, 8, unit="s",
      description="Percentiles are computed from histogram BUCKETS, so they are estimates (good to a bucket boundary).")
panel("timeseries", "Top routes by request rate",
      [(f"topk(8, sum by (method, route) (rate(http_request_duration_seconds_count{{{API}}}[{RATE}])))", "{{method}} {{route}}")],
      0, 14, 12, 8, unit="reqps")
panel("timeseries", "p95 latency by route",
      [(f"topk(8, histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket{{{API}}}[{RATE}]))))", "{{route}}")],
      12, 14, 12, 8, unit="s")

# ---------------- Row 3: AI pipeline ----------------
row("AI pipeline (Groq via BullMQ)", 22)
panel("timeseries", "AI job duration p50 / p95",
      [(f"histogram_quantile({q}, sum by (le, mode) (rate(ai_job_duration_seconds_bucket[{RATE}])))", f"p{int(q*100)} {{{{mode}}}}")
       for q in (0.5, 0.95)],
      0, 23, 8, 8, unit="s", description="queue = through BullMQ workers, direct = Redis down, called Groq inline.")
panel("timeseries", "AI jobs / min by outcome",
      [(f"sum by (outcome) (rate(ai_job_duration_seconds_count[{RATE}])) * 60", "{{outcome}}")],
      8, 23, 8, 8, unit="short")
panel("timeseries", "AI queue depth",
      [("max by (state) (ai_queue_jobs)", "{{state}}")],
      16, 23, 8, 8, unit="short",
      description="Every API pod reports the same shared queue, so max() and not sum(). Growing 'waiting' = add workers.")

# ---------------- Row 4: cache + abuse protection ----------------
row("Cache and abuse protection", 31)
panel("timeseries", "Cache hit ratio",
      [(f'sum by (cache) (rate(cache_requests_total{{result="hit"}}[{RATE}])) / sum by (cache) (rate(cache_requests_total[{RATE}]))', "{{cache}}")],
      0, 32, 12, 8, unit="percentunit", defaults={"min": 0, "max": 1},
      description="ai = cached AI explanations, list = cached dashboard lists.")
panel("timeseries", "Rejected requests / min",
      [(f"sum by (reason) (rate(requests_rejected_total[{RATE}])) * 60", "{{reason}}")],
      12, 32, 12, 8, unit="short", description="Rate limits per limiter + daily AI quota.")

# ---------------- Row 5: Node.js runtime ----------------
row("Node.js runtime (per pod)", 40)
panel("timeseries", "Event loop lag p99",
      [(f"nodejs_eventloop_lag_p99_seconds{{{API}}}", "{{pod}}")],
      0, 41, 8, 8, unit="s",
      description="Time callbacks wait for the single JS thread. High = CPU-bound work (bcrypt, big JSON) is blocking it.")
panel("timeseries", "Heap used",
      [(f"nodejs_heap_size_used_bytes{{{API}}}", "{{pod}}")],
      8, 41, 8, 8, unit="bytes", description="Steady growth that never drops after GC = memory leak. Pod limit is 512Mi.")
panel("timeseries", "CPU",
      [(f"rate(process_cpu_seconds_total{{{API}}}[{RATE}])", "{{pod}}")],
      16, 41, 8, 8, unit="short", description="Cores used. The HPA scales at 60% of the 100m request.")

# ---------------- Row 6: logs (Loki) ----------------
row("Logs (Loki)", 49)
panel("timeseries", "Log lines by level",
      [('sum by (level) (count_over_time({namespace="proprep", container=~"$container", level=~"$level"} [$__auto]))', "{{level}}")],
      0, 50, 24, 6, ds=LOKI, unit="short", description="A LogQL METRIC query: counts lines, like PromQL on logs.")
panel("logs", "Logs", [('{namespace="proprep", container=~"$container", level=~"$level"} |= "$search"', "")],
      0, 56, 24, 14, ds=LOKI,
      description='Filter one request end to end: {container="api"} | req_id="<id from the X-Request-Id header>"',
      options={"showTime": True, "wrapLogMessage": True, "sortOrder": "Descending", "enableLogDetails": True})

dashboard = {
    "uid": "proprep-api",
    "title": "ProPrep API",
    "tags": ["proprep"],
    "timezone": "browser",
    "refresh": "30s",
    "time": {"from": "now-1h", "to": "now"},
    "schemaVersion": 41,
    "editable": False,
    "templating": {"list": [
        {"name": "container", "label": "Container", "type": "custom", "query": "api,worker,web",
         "multi": True, "includeAll": True, "allValue": ".+",
         "current": {"text": ["api", "worker"], "value": ["api", "worker"]}},
        {"name": "level", "label": "Level", "type": "custom", "query": "info,warn,error,fatal",
         "multi": True, "includeAll": True, "allValue": ".*",
         "current": {"text": "All", "value": "$__all"}},
        {"name": "search", "label": "Search", "type": "textbox", "query": "", "current": {"text": "", "value": ""}},
    ]},
    "panels": panels,
}

out = pathlib.Path(__file__).resolve().parents[1] / "31-grafana-dashboard.yaml"
body = json.dumps(dashboard, indent=2)
yaml = (
    "# GENERATED by monitoring/dashboards/generate.py: edit that file, not this one.\n"
    "apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: grafana-dashboard-proprep\n  namespace: monitoring\n"
    "data:\n  proprep-api.json: |\n" + "\n".join("    " + line for line in body.splitlines()) + "\n"
)
out.write_text(yaml, encoding="utf-8", newline="\n")
print(f"wrote {out} ({len(panels)} panels)")
