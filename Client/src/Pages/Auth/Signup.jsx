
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

const Signup = ({ setCurrentPage }) => {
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
        if (!fullName.trim()) { setError("Please enter your full name."); return; }
        if (!validateEmail(email)) { setError("Please enter a valid email address."); return; }
        if (password.length < 8) { setError("Password must be at least 8 characters."); return; }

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
            setError(error.response?.data?.message || "Something went wrong, please try again!");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="w-full p-8 bg-white rounded-2xl">
            <div className="mb-6">
                <h3 className="text-2xl font-bold tracking-tight text-[#454451]">
                    Create your account
                </h3>
                <p className="mt-1 text-sm text-[#777482]">
                    Start practising for your next interview in minutes.
                </p>
            </div>

            <form onSubmit={handleSignUp} className="space-y-5" noValidate>
                <ProfilePhotoSelector image={profilePic} setImage={setProfilePic} />

                <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    label="Full name"
                    placeholder="Jane Doe"
                    type="text"
                    autoComplete="name"
                />

                <Input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    label="Email address"
                    placeholder="you@example.com"
                    type="email"
                    autoComplete="email"
                />

                <Input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    label="Password"
                    placeholder="At least 8 characters"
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
                    {isLoading ? <><Spinner /> Creating account...</> : 'Create account'}
                </button>

                <p className="pt-2 text-center text-sm text-[#777482]">
                    Already have an account?{" "}
                    <button
                        type="button"
                        className="font-semibold text-[#82779F] hover:text-[#454451] hover:underline"
                        onClick={() => setCurrentPage("login")}
                    >
                        Log in
                    </button>
                </p>
            </form>
        </div>
    );
};

export default Signup;
