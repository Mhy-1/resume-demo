import React, { useState } from 'react';
import { profileApi } from '../../../services/api';
import AddEditModal from '../shared/AddEditModal';
import ItemCard from '../shared/ItemCard';

const experienceFields = [
    { name: 'job_title', label: 'Job Title', type: 'text', required: true, placeholder: 'Senior Software Engineer' },
    { name: 'company', label: 'Company', type: 'text', required: true, placeholder: 'Tech Company Inc.' },
    { name: 'industry', label: 'Industry', type: 'text', placeholder: 'Technology' },
    { name: 'location', label: 'Location', type: 'text', placeholder: 'San Francisco, CA' },
    { name: 'employment_type', label: 'Employment Type', type: 'select', options: [
        { value: 'full-time', label: 'Full-time' },
        { value: 'part-time', label: 'Part-time' },
        { value: 'contract', label: 'Contract' },
        { value: 'freelance', label: 'Freelance' },
        { value: 'internship', label: 'Internship' }
    ]},
    { name: 'start_date', label: 'Start Date', type: 'month', placeholder: '2020-01' },
    { name: 'end_date', label: 'End Date', type: 'month', placeholder: '2023-12' },
    { name: 'is_current', label: 'Currently Working Here', type: 'checkbox' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Brief description of your role...' },
    { name: 'achievements', label: 'Key Achievements', type: 'list', placeholder: 'Add achievement...' },
    { name: 'technologies', label: 'Technologies Used', type: 'tags', placeholder: 'Add technology...' },
    { name: 'skills_tags', label: 'Skills Tags', type: 'tags', placeholder: 'Add skill tag...' },
    { name: 'importance', label: 'Importance', type: 'importance' }
];

export default function Experience({ profile, onRefresh }) {
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [loading, setLoading] = useState(false);

    const experiences = profile?.experience || [];

    const handleAdd = () => {
        setEditItem(null);
        setShowModal(true);
    };

    const handleEdit = (item) => {
        setEditItem(item);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this experience?')) return;
        setLoading(true);
        try {
            await profileApi.deleteExperience(id);
            onRefresh('experience');
        } catch (err) {
            alert('Failed to delete experience');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (data) => {
        setLoading(true);
        try {
            if (editItem) {
                await profileApi.updateExperience(editItem.id, data);
            } else {
                await profileApi.addExperience(data);
            }
            setShowModal(false);
            onRefresh('experience');
        } catch (err) {
            alert('Failed to save experience');
        } finally {
            setLoading(false);
        }
    };

    const formatDateRange = (start, end, isCurrent) => {
        if (!start) return '';
        const startStr = start;
        const endStr = isCurrent ? 'Present' : (end || 'Present');
        return `${startStr} - ${endStr}`;
    };

    const renderCard = (exp) => (
        <ItemCard
            key={exp.id}
            title={exp.job_title}
            subtitle={`${exp.company}${exp.location ? ` • ${exp.location}` : ''}`}
            meta={[
                formatDateRange(exp.start_date, exp.end_date, exp.is_current),
                exp.employment_type
            ].filter(Boolean)}
            description={exp.description}
            tags={exp.skills_tags}
            importance={exp.importance}
            achievements={exp.achievements}
            onEdit={() => handleEdit(exp)}
            onDelete={() => handleDelete(exp.id)}
        />
    );

    return (
        <div className="section-container">
            <div className="section-header">
                <h2 className="section-title">Work Experience</h2>
                <button className="add-button" onClick={handleAdd}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    Add Experience
                </button>
            </div>

            {experiences.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                        </svg>
                    </div>
                    <h3 className="empty-state-title">No work experience yet</h3>
                    <p className="empty-state-description">Add your work history to build a compelling resume</p>
                    <button className="add-button" onClick={handleAdd}>Add Your First Experience</button>
                </div>
            ) : (
                <div className="items-grid">
                    {experiences.map(renderCard)}
                </div>
            )}

            {showModal && (
                <AddEditModal
                    title={editItem ? 'Edit Experience' : 'Add Experience'}
                    fields={experienceFields}
                    initialData={editItem || { employment_type: 'full-time' }}
                    onSave={handleSave}
                    onClose={() => setShowModal(false)}
                    loading={loading}
                />
            )}
        </div>
    );
}
