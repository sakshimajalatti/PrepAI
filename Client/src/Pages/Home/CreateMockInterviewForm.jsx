import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic } from 'lucide-react';
import PracticeSetupForm from '../../components/Inputs/PracticeSetupForm';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';

const CreateMockInterviewForm = ({ onClose }) => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ role: '', experience: '', topicsToFocus: '', note: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

    const handleCreateMockInterview = async (e) => {
        e.preventDefault();
        const { role, experience, topicsToFocus, note } = formData;

        if (!role.trim() || !experience || !topicsToFocus.trim()) {
            setError('Please fill in all required fields.');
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
            setError(apiError?.response?.data?.message || 'Something went wrong. Please try again!');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PracticeSetupForm
            icon={Mic}
            title="New AI mock interview"
            description="6 questions, one at a time. The AI reads each question aloud and you answer by voice. You'll need a microphone."
            formData={formData}
            onChange={handleChange}
            onSubmit={handleCreateMockInterview}
            isLoading={isLoading}
            error={error}
            submitLabel="Start interview"
            loadingLabel="Preparing your interview..."
            hints={{ role: 'e.g. Software Engineer', topics: 'Comma-separated, e.g. React, Node.js, OOP' }}
            extraField={{ key: 'note', label: 'Instructions for the interviewer (optional)', placeholder: 'e.g. Include one behavioural question' }}
        />
    );
};

export default CreateMockInterviewForm;
