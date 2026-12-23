import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Activity, AlertTriangle, Camera, CameraOff, Eye, RefreshCw } from 'lucide-react';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';

const FRAME_INTERVAL_MS = 400;

const FRAMING_STYLES = {
    optimal: 'bg-emerald-50 text-emerald-700',
    partial: 'bg-amber-50 text-amber-700',
    too_close: 'bg-amber-50 text-amber-700',
    too_far: 'bg-amber-50 text-amber-700',
    no_person: 'bg-rose-50 text-rose-700',
};

/**
 * Reusable webcam-based MediaPipe Body Language Monitor.
 *
 * Uses a VIDEO-ONLY MediaStream so it runs simultaneously alongside the
 * interview microphone / MediaRecorder / Sarvam STT without any audio conflict.
 * If the user denies camera access or the Python MediaPipe service is offline,
 * it degrades gracefully while letting the voice interview continue normally.
 */
const BodyLanguageMonitor = forwardRef(({ workflowContext = 'mock_interview', onStatusChange }, ref) => {
    const [serviceAvailable, setServiceAvailable] = useState(null); // null = checking, true/false
    const [isActive, setIsActive] = useState(false);
    const [isStarting, setIsStarting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [latestAnalysis, setLatestAnalysis] = useState(null);

    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);
    const sessionIdRef = useRef(null);
    const timerRef = useRef(null);
    const inFlightRef = useRef(false);
    const startTsRef = useRef(null);
    const mountedRef = useRef(true);

    const releaseStreamAndTimer = useCallback(() => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        inFlightRef.current = false;
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
    }, []);

    const closeBackendSession = useCallback(async () => {
        const sid = sessionIdRef.current;
        if (!sid) return null;
        sessionIdRef.current = null;
        try {
            const res = await axiosInstance.delete(API_PATHS.BODY_LANGUAGE.CLOSE(sid));
            return res.data?.summary || null;
        } catch {
            try {
                const res = await axiosInstance.get(API_PATHS.BODY_LANGUAGE.SUMMARY(sid));
                return res.data?.summary || null;
            } catch {
                return null;
            }
        }
    }, []);

    const stopMonitoring = useCallback(async () => {
        releaseStreamAndTimer();
        const summary = await closeBackendSession();
        if (mountedRef.current) {
            setIsActive(false);
            onStatusChange?.(false);
        }
        return summary;
    }, [releaseStreamAndTimer, closeBackendSession, onStatusChange]);

    useImperativeHandle(
        ref,
        () => ({
            stopAndCollectSummary: stopMonitoring,
            isActive: () => Boolean(sessionIdRef.current),
        }),
        [stopMonitoring]
    );

    const captureAndAnalyzeFrame = useCallback(async () => {
        if (inFlightRef.current || !sessionIdRef.current || !videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;

        inFlightRef.current = true;
        try {
            const canvas = canvasRef.current;
            const targetW = 360;
            const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
            canvas.width = targetW;
            canvas.height = targetH;

            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            // Mirror horizontally to match preview orientation
            ctx.save();
            ctx.translate(targetW, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, targetW, targetH);
            ctx.restore();

            const imageBase64 = canvas.toDataURL('image/jpeg', 0.68);
            const tsSec = (performance.now() - (startTsRef.current || performance.now())) / 1000;

            const res = await axiosInstance.post(API_PATHS.BODY_LANGUAGE.ANALYZE_FRAME(sessionIdRef.current), {
                image_base64: imageBase64,
                timestamp_sec: tsSec,
            });
            if (mountedRef.current && res.data?.analysis) {
                setLatestAnalysis(res.data.analysis);
            }
        } catch (err) {
            // Avoid spamming error state on a single transient frame drop
            if (err?.response?.status === 503 || err?.response?.status === 404) {
                if (mountedRef.current) {
                    setErrorMsg('Body language service went offline. Voice interview continues normally.');
                }
                releaseStreamAndTimer();
                if (mountedRef.current) {
                    setIsActive(false);
                    setServiceAvailable(false);
                    onStatusChange?.(false);
                }
            }
        } finally {
            inFlightRef.current = false;
        }
    }, [releaseStreamAndTimer, onStatusChange]);

    const startMonitoring = async () => {
        if (isStarting || isActive) return;
        setErrorMsg('');
        setIsStarting(true);

        try {
            // 1. Create MediaPipe session first
            const sessionRes = await axiosInstance.post(API_PATHS.BODY_LANGUAGE.CREATE_SESSION, {
                workflow_context: workflowContext,
            });
            const sid = sessionRes.data?.session_id;
            if (!sid) throw new Error('Could not initialize body language session.');
            sessionIdRef.current = sid;
            const loadedModels = sessionRes.data?.loaded_models;
            if (loadedModels && typeof loadedModels === 'object' && !Object.values(loadedModels).some(Boolean)) {
                throw new Error(
                    'MediaPipe model files are missing on this machine. Run "python download_models.py" inside PrepAI/body-language-service and restart the server.'
                );
            }
            setServiceAvailable(true);

            // 2. Request video-only webcam stream (keeps mic free for Sarvam STT)
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
                audio: false,
            });
            streamRef.current = stream;

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play().catch(() => { });
            }

            startTsRef.current = performance.now();
            setLatestAnalysis(null);
            setIsActive(true);
            onStatusChange?.(true);

            timerRef.current = setInterval(captureAndAnalyzeFrame, FRAME_INTERVAL_MS);
        } catch (err) {
            releaseStreamAndTimer();
            await closeBackendSession();
            if (mountedRef.current) {
                const msg =
                    err?.response?.status === 503
                        ? 'Body language analysis service is offline. You can still complete the voice interview.'
                        : err?.response?.status === 504
                            ? 'Body language models are still warming up. Please click "Enable camera" again in a moment.'
                            : err?.name === 'NotAllowedError'
                                ? 'Camera permission denied. Allow camera access to enable posture feedback.'
                                : err?.response?.data?.message || err?.message || 'Unable to start camera monitoring.';
                setErrorMsg(msg);
                setIsActive(false);
                if (err?.response?.status === 503) setServiceAvailable(false);
                onStatusChange?.(false);
            }
        } finally {
            if (mountedRef.current) setIsStarting(false);
        }
    };

    const handleRecalibrate = async () => {
        if (!sessionIdRef.current) return;
        try {
            await axiosInstance.post(API_PATHS.BODY_LANGUAGE.CALIBRATE(sessionIdRef.current));
        } catch {
            // non-fatal
        }
    };

    useEffect(() => {
        mountedRef.current = true;
        axiosInstance
            .get(API_PATHS.BODY_LANGUAGE.HEALTH)
            .then((res) => {
                if (mountedRef.current) setServiceAvailable(Boolean(res.data?.available));
            })
            .catch(() => {
                if (mountedRef.current) setServiceAvailable(false);
            });

        return () => {
            mountedRef.current = false;
            releaseStreamAndTimer();
            if (sessionIdRef.current) {
                const sid = sessionIdRef.current;
                sessionIdRef.current = null;
                axiosInstance.delete(API_PATHS.BODY_LANGUAGE.CLOSE(sid)).catch(() => { });
            }
        };
    }, [releaseStreamAndTimer]);

    const framing = latestAnalysis?.framing;
    const framingClass = FRAMING_STYLES[framing?.status] || 'bg-slate-100 text-slate-600';
    const engagementScore = latestAnalysis?.camera_engagement_score;
    const alerts = latestAnalysis?.active_alerts || [];

    return (
        <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <Activity className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div>
                        <p className="text-sm font-semibold text-slate-900">Body language & posture monitor</p>
                        <p className="text-xs text-slate-500">
                            Optional · Tracks head tilt, posture, hand movement & camera engagement (head to waist)
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {isActive && (
                        <button
                            type="button"
                            onClick={handleRecalibrate}
                            className="btn-ghost px-2.5 py-1.5 text-xs"
                            title="Recalibrate neutral upright posture"
                        >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Recalibrate
                        </button>
                    )}
                    {isActive ? (
                        <button type="button" onClick={stopMonitoring} className="btn-secondary px-3 py-1.5 text-xs">
                            <CameraOff className="h-3.5 w-3.5" aria-hidden="true" /> Turn off camera
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={startMonitoring}
                            disabled={isStarting || serviceAvailable === false}
                            className="btn-secondary px-3 py-1.5 text-xs"
                        >
                            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                            {isStarting ? 'Starting...' : 'Enable camera'}
                        </button>
                    )}
                </div>
            </div>

            {serviceAvailable === false && !errorMsg && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    MediaPipe body-language service is currently offline. Your voice interview (Groq + Sarvam STT) works normally without it.
                </p>
            )}

            {errorMsg && (
                <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {errorMsg}
                </p>
            )}

            <div className={`mt-4 grid grid-cols-1 gap-4 md:grid-cols-5 ${isActive ? '' : 'hidden'}`}>
                <div className="relative overflow-hidden rounded-xl bg-slate-900 md:col-span-2">
                    <video
                        ref={videoRef}
                        muted
                        playsInline
                        className="aspect-video w-full -scale-x-100 object-cover"
                    />
                    {framing?.status && (
                        <span className={`badge absolute bottom-2 left-2 ${framingClass}`}>
                            {framing.status.replace('_', ' ')}
                        </span>
                    )}
                </div>

                <div className="flex flex-col justify-between gap-3 md:col-span-3">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg bg-slate-50 p-3">
                            <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                                <Eye className="h-3 w-3" aria-hidden="true" /> Engagement
                            </p>
                            <p className="mt-1 text-lg font-bold text-slate-900">
                                {typeof engagementScore === 'number' ? `${Math.round(engagementScore)}%` : '–'}
                            </p>
                        </div>

                        <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Posture</p>
                            <p className={`mt-1 text-sm font-semibold ${
                                latestAnalysis?.calibrated &&
                                (latestAnalysis?.metrics?.slouching?.detected ||
                                    latestAnalysis?.metrics?.shoulder_alignment?.detected ||
                                    latestAnalysis?.metrics?.leaning?.detected ||
                                    latestAnalysis?.metrics?.head_tilt?.detected)
                                    ? 'text-amber-700'
                                    : latestAnalysis?.calibrated
                                      ? 'text-emerald-700'
                                      : 'text-slate-900'
                            }`}>
                                {latestAnalysis?.calibrated
                                    ? latestAnalysis?.metrics?.slouching?.detected
                                        ? 'Slouching'
                                        : latestAnalysis?.metrics?.leaning?.label === 'leaning_forward'
                                          ? 'Leaning forward'
                                          : latestAnalysis?.metrics?.leaning?.label === 'leaning_backward'
                                            ? 'Leaning back'
                                            : latestAnalysis?.metrics?.shoulder_alignment?.detected
                                              ? 'Uneven shoulders'
                                              : latestAnalysis?.metrics?.head_tilt?.detected
                                                ? 'Head tilted'
                                                : 'Upright (Good)'
                                    : `Calibrating ${Math.round((latestAnalysis?.calibration_progress || 0) * 100)}%`}
                            </p>
                        </div>

                        <div className="col-span-2 rounded-lg bg-slate-50 p-3 sm:col-span-1">
                            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Framing</p>
                            <p className="mt-1 text-xs font-medium leading-snug text-slate-700">
                                {framing?.guidance || 'Align head to waist'}
                            </p>
                        </div>
                    </div>

                    {alerts.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                            {alerts.map((alert) => (
                                <span
                                    key={alert}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800"
                                >
                                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    {alert}
                                </span>
                            ))}
                        </div>
                    ) : framing?.status === 'no_person' ? (
                        <p className="text-xs text-amber-700">
                            {framing?.guidance ||
                                'No upper body detected. Face the camera with good lighting and keep your face uncovered.'}
                        </p>
                    ) : (
                        <p className="text-xs text-emerald-700">
                            {latestAnalysis
                                ? 'No posture or distraction alerts right now — keep it up.'
                                : 'Analyzing first frames... hold an upright posture briefly to calibrate.'}
                        </p>
                    )}
                </div>
            </div>

            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        </div>
    );
});

BodyLanguageMonitor.displayName = 'BodyLanguageMonitor';

export default BodyLanguageMonitor;
