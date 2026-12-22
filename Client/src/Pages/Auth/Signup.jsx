
import React, { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { validateEmail } from '../../utils/helper';
import Input from '../../components/Inputs/Input';
import ProfilePhotoSelector from '../../components/Inputs/ProfilePhotoSelector';
import Spinner from '../../components/ui/Spinner';
import { UserContext } from '../../context/user-context';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import uploadImage from '../../utils/uploadImage';
import { useTranslation } from '../../i18n/useTranslation';

const Signup = ({ setCurrentPage }) => {
    const { t } = useTranslation();
    const { updateUser } = useContext(UserContext);
    const [profilePic, setProfilePic] = useState(null);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();

    const handleSignUp = async (e) => {
        e.preventDefault();
        if (!fullName.trim()) { setError(t('auth.fullNameRequired')); return; }
        if (!validateEmail(email)) { setError(t('auth.invalidEmail')); return; }
        if (password.length < 8) { setError(t('auth.passwordMinLength')); return; }

        setError("");
        setIsLoading(true);

        try {
            let profileImageUrl = "";
            if (profilePic) {
                const imgUploadRes = await uploadImage(profilePic);
                profileImageUrl = imgUploadRes.imageUrl || "";
            }
            const response = await axiosInstance.post(API_PATHS.AUTH.REGISTER, { name: fullName.trim(), email, password, profileImageUrl });
            const { token } = response.data;
            if (token) {
                localStorage.setItem("token", token);
                updateUser(response.data);
                navigate("/dashboard", { replace: true });
            }
        } catch (error) {
            setError(error.response?.data?.message || t('common.somethingWentWrong'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="w-full p-8 bg-white rounded-2xl">
            <div className="mb-6">
                <h3 className="text-2xl font-bold tracking-tight text-[#454451]">
                    {t('auth.signupTitle')}
                </h3>
                <p className="mt-1 text-sm text-[#777482]">
                    {t('auth.signupSubtitle')}
                </p>
            </div>

            <form onSubmit={handleSignUp} className="space-y-5" noValidate>
                <ProfilePhotoSelector image={profilePic} setImage={setProfilePic} />

                <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    label={t('auth.fullNameLabel')}
                    placeholder={t('auth.fullNamePlaceholder')}
                    type="text"
                    autoComplete="name"
                />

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
                    placeholder={t('auth.passwordMinPlaceholder')}
                    type="password"
                    autoComplete="new-password"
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
                    {isLoading ? <><Spinner /> {t('auth.creatingAccount')}</> : t('auth.signupButton')}
                </button>

                <p className="pt-2 text-center text-sm text-[#777482]">
                    {t('auth.haveAccount')}{" "}
                    <button
                        type="button"
                        className="font-semibold text-[#82779F] hover:text-[#454451] hover:underline"
                        onClick={() => setCurrentPage("login")}
                    >
                        {t('auth.loginLink')}
                    </button>
                </p>
            </form>
        </div>
    );
};

export default Signup;
