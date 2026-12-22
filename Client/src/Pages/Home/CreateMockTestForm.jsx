import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ListChecks } from 'lucide-react';
import PracticeSetupForm from '../../components/Inputs/PracticeSetupForm';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';

const CreateMockTestForm = ({ onClose }) => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ role: '', experience: '', topicsToFocus: '', note: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

    const handleCreateMockTest = async (e) => {
        e.preventDefault();
        const { role, experience, topicsToFocus, note } = formData;

        if (!role.trim() || !experience || !topicsToFocus.trim()) {
            setError('Please fill in all required fields.');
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
            setError(apiError?.response?.data?.message || 'Something went wrong. Please try again!');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PracticeSetupForm
            icon={ListChecks}
            title="New mock test"
            description="Generate a 10-question multiple-choice test with explanations for every answer."
            formData={formData}
            onChange={handleChange}
            onSubmit={handleCreateMockTest}
            isLoading={isLoading}
            error={error}
            submitLabel="Generate mock test"
            loadingLabel="Generating mock test..."
            hints={{ role: 'e.g. Backend Developer', topics: 'Comma-separated, e.g. Node.js, SQL, System Design' }}
            extraField={{ key: 'note', label: 'Additional note (optional)', placeholder: 'e.g. Focus on tricky edge cases' }}
        />
    );
};

export default CreateMockTestForm;
