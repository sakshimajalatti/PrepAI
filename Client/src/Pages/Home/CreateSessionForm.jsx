import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenCheck } from 'lucide-react';
import PracticeSetupForm from '../../components/Inputs/PracticeSetupForm';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';

const CreateSessionForm = ({ onClose }) => {
    const [formData, setFormData] = useState({ role: "", experience: "", topicsToFocus: "", description: "" });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const navigate = useNavigate();

    const handleChange = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

    const handleCreateSession = async (e) => {
        e.preventDefault();
        const { role, experience, topicsToFocus } = formData;

        if (!role.trim() || !experience || !topicsToFocus.trim()) {
            setError("Please fill in all required fields.");
            return;
        }

        setError("");
        setIsLoading(true);

        try {
            // 1. AI generates the questions, 2. the session is saved with them.
            const aiResponse = await axiosInstance.post(API_PATHS.AI.GENERATE_QUESTION, {
                role,
                experience,
                topicsToFocus,
                numberOfQuestions: 10,
            });

            const response = await axiosInstance.post(API_PATHS.SESSION.CREATE, {
                ...formData,
                questions: aiResponse.data,
            });

            if (response.data?.session?._id) {
                navigate(`/interview-prep/${response.data.session._id}`);
                onClose?.();
            }
        } catch (apiError) {
            setError(apiError.response?.data?.message || "Something went wrong. Please try again!");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PracticeSetupForm
            icon={BookOpenCheck}
            title="New Q&A session"
            description="Tell us the role you're preparing for and get 10 tailored questions with model answers."
            formData={formData}
            onChange={handleChange}
            onSubmit={handleCreateSession}
            isLoading={isLoading}
            error={error}
            submitLabel="Create session"
            loadingLabel="Generating questions..."
            extraField={{ key: 'description', label: 'Description (optional)', placeholder: 'Any specific goals for this session' }}
        />
    );
};

export default CreateSessionForm;
