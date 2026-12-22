import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenCheck } from 'lucide-react';
import PracticeSetupForm from '../../components/Inputs/PracticeSetupForm';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import { useTranslation } from '../../i18n/useTranslation';

const CreateSessionForm = ({ onClose }) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({ role: "", experience: "", topicsToFocus: "", description: "" });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const navigate = useNavigate();

    const handleChange = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

    const handleCreateSession = async (e) => {
        e.preventDefault();
        const { role, experience, topicsToFocus } = formData;

        if (!role.trim() || !experience || !topicsToFocus.trim()) {
            setError(t('forms.requiredError'));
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
            setError(apiError.response?.data?.message || t('common.somethingWentWrong'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PracticeSetupForm
            icon={BookOpenCheck}
            title={t('forms.sessionTitle')}
            description={t('forms.sessionDesc')}
            formData={formData}
            onChange={handleChange}
            onSubmit={handleCreateSession}
            isLoading={isLoading}
            error={error}
            submitLabel={t('forms.sessionSubmit')}
            loadingLabel={t('forms.sessionLoading')}
            extraField={{ key: 'description', label: t('forms.sessionExtraLabel'), placeholder: t('forms.sessionExtraPlaceholder') }}
        />
    );
};

export default CreateSessionForm;
