import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic } from 'lucide-react';
import PracticeSetupForm from '../../components/Inputs/PracticeSetupForm';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import { useTranslation } from '../../i18n/useTranslation';

const CreateMockInterviewForm = ({ onClose }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ role: '', experience: '', topicsToFocus: '', note: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

    const handleCreateMockInterview = async (e) => {
        e.preventDefault();
        const { role, experience, topicsToFocus, note } = formData;

        if (!role.trim() || !experience || !topicsToFocus.trim()) {
            setError(t('forms.requiredError'));
            return;
        }

        setError('');
        setIsLoading(true);

        try {
            const aiResponse = await axiosInstance.post(API_PATHS.AI.GENERATE_MOCK_INTERVIEW_QUESTIONS, {
                role,
                experience,
                topicsToFocus,
                note,
                numberOfQuestions: 6,
            });

            const response = await axiosInstance.post(API_PATHS.MOCK_INTERVIEW.CREATE, {
                ...formData,
                questions: aiResponse.data,
            });

            if (response.data?.mockInterview?._id) {
                navigate(`/ai-mock-interview/${response.data.mockInterview._id}`);
                onClose?.();
            }
        } catch (apiError) {
            setError(apiError?.response?.data?.message || t('common.somethingWentWrong'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PracticeSetupForm
            icon={Mic}
            title={t('forms.interviewTitle')}
            description={t('forms.interviewDesc')}
            formData={formData}
            onChange={handleChange}
            onSubmit={handleCreateMockInterview}
            isLoading={isLoading}
            error={error}
            submitLabel={t('forms.interviewSubmit')}
            loadingLabel={t('forms.interviewLoading')}
            hints={{ role: t('forms.interviewRoleHint'), topics: t('forms.interviewTopicsHint') }}
            extraField={{ key: 'note', label: t('forms.interviewExtraLabel'), placeholder: t('forms.interviewExtraPlaceholder') }}
        />
    );
};

export default CreateMockInterviewForm;
