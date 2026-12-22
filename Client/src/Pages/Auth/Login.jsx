
import React, { useContext, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { validateEmail } from '../../utils/helper';
import Input from '../../components/Inputs/Input';
import Spinner from '../../components/ui/Spinner';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import { UserContext } from '../../context/user-context';
import { useTranslation } from '../../i18n/useTranslation';

const Login = ({ setCurrentPage }) => {
    const { t } = useTranslation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { updateUser } = useContext(UserContext);

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!validateEmail(email)) {
            setError(t('auth.invalidEmail'));
            return;
        }
        if (!password) {
            setError(t('auth.passwordRequired'));
            return;
        }
        setError("");
        setIsLoading(true);

        try {
            const response = await axiosInstance.post(API_PATHS.AUTH.LOGIN, { email, password });
            const { token } = response.data;
            if (token) {
                localStorage.setItem("token", token);
                updateUser(response.data);
                navigate(location.state?.from || "/dashboard", { replace: true });
            }
        } catch (error) {
            setError(error.response?.data?.message || t('common.somethingWentWrong'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="w-full p-8 bg-white rounded-2xl">
            <div className="mb-8">
                <h3 className="text-2xl font-bold tracking-tight text-[#454451]">
                    {t('auth.loginTitle')}
                </h3>
                <p className="mt-1 text-sm text-[#777482]">
                    {t('auth.loginSubtitle')}
                </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5" noValidate>
                <Input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    label={t('auth.emailLabel')}
                    placeholder={t('auth.emailPlaceholder')}
                    type="email"
                    autoComplete="email"
                />

                <Input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    label={t('auth.passwordLabel')}
                    placeholder={t('auth.passwordPlaceholder')}
                    type="password"
                    autoComplete="current-password"
                />

                {error && (
                    <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full rounded-xl bg-[#454451] py-3 font-semibold text-white transition-all duration-200 hover:bg-[#625D75] disabled:opacity-60"
                >
                    {isLoading ? <><Spinner /> {t('auth.loggingIn')}</> : t('auth.loginButton')}
                </button>

                <p className="pt-2 text-center text-sm text-[#777482]">
                    {t('auth.noAccount')}{" "}
                    <button
                        type="button"
                        className="font-semibold text-[#82779F] hover:text-[#454451] hover:underline"
                        onClick={() => setCurrentPage("signup")}
                    >
                        {t('auth.signUpLink')}
                    </button>
                </p>
            </form>
        </div>
    );
};

export default Login;
