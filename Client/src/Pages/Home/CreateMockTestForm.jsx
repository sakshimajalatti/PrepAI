import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ListChecks } from 'lucide-react';
import PracticeSetupForm from '../../components/Inputs/PracticeSetupForm';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import { useTranslation } from '../../i18n/useTranslation';

const CreateMockTestForm = ({ onClose }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ role: '', experience: '', topicsToFocus: '', note: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

    const handleCreateMockTest = async (e) => {
        e.preventDefault();
        const { role, experience, topicsToFocus, note } = formData;

        if (!role.trim() || !experience || !topicsToFocus.trim()) {
            setError(t('forms.requiredError'));
            return;
        }

        setError('');
        setIsLoading(true);

        try {
            const aiResponse = await axiosInstance.post(API_PATHS.AI.GENERATE_MOCK_TEST, {
                role,
                experience,
                topicsToFocus,
                note,
                numberOfQuestions: 10,
            });

            const response = await axiosInstance.post(API_PATHS.MOCK_TEST.CREATE, {
                ...formData,
                questions: aiResponse.data,
            });

            if (response.data?.mockTest?._id) {
                navigate(`/mock-test/${response.data.mockTest._id}`);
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
            icon={ListChecks}
            title={t('forms.mockTestTitle')}
            description={t('forms.mockTestDesc')}
            formData={formData}
            onChange={handleChange}
            onSubmit={handleCreateMockTest}
            isLoading={isLoading}
            error={error}
            submitLabel={t('forms.mockTestSubmit')}
            loadingLabel={t('forms.mockTestLoading')}
            hints={{ role: t('forms.mockTestRoleHint'), topics: t('forms.mockTestTopicsHint') }}
            extraField={{ key: 'note', label: t('forms.mockTestExtraLabel'), placeholder: t('forms.mockTestExtraPlaceholder') }}
        />
    );
};

export default CreateMockTestForm;
