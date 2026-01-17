import React, { useState } from 'react';
import { profileApi } from '../../../services/api';
import AddEditModal from '../shared/AddEditModal';
import ItemCard from '../shared/ItemCard';

const educationFields = [
    { name: 'institution', label: 'Institution', type: 'text', required: true, placeholder: 'University Name' },
    { name: 'degree_type', label: 'Degree Type', type: 'select', options: [
        { value: 'High School', label: 'High School' },
        { value: 'Associate', label: 'Associate' },
        { value: 'Bachelor', label: 'Bachelor' },
        { value: 'Master', label: 'Master' },
        { value: 'PhD', label: 'PhD' },
        { value: 'Certificate', label: 'Certificate' },
        { value: 'Diploma', label: 'Diploma' }
    ]},
    { name: 'field_of_study', label: 'Field of Study', type: 'text', placeholder: 'Computer Science' },
    { name: 'location', label: 'Location', type: 'text', placeholder: 'City, Country' },
    { name: 'start_date', label: 'Start Date', type: 'month', placeholder: '2019-09' },
    { name: 'graduation_date', label: 'Graduation Date', type: 'month', placeholder: '2023-06' },
    { name: 'gpa', label: 'GPA', type: 'text', placeholder: '3.8/4.0' },
    { name: 'honors', label: 'Honors & Awards', type: 'list', placeholder: 'Add honor...' },
    { name: 'relevant_coursework', label: 'Relevant Coursework', type: 'tags', placeholder: 'Add course...' },
    { name: 'importance', label: 'Importance', type: 'importance' }
];

export default function Education({ profile, onRefresh }) {
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [loading, setLoading] = useState(false);

    const educationList = profile?.education || [];

    const handleAdd = () => {
        setEditItem(null);
        setShowModal(true);
    };

    const handleEdit = (item) => {
        setEditItem(item);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this education entry?')) return;
        setLoading(true);
        try {
            await profileApi.deleteEducation(id);
            onRefresh('education');
        } catch (err) {
            alert('Failed to delete education');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (data) => {
        setLoading(true);
        try {
            if (editItem) {
                await profileApi.updateEducation(editItem.id, data);
            } else {
                await profileApi.addEducation(data);
            }
            setShowModal(false);
            onRefresh('education');
        } catch (err) {
            alert('Failed to save education');
        } finally {
            setLoading(false);
        }
    };

    const renderCard = (edu) => (
        <ItemCard
            key={edu.id}
            title={`${edu.degree_type || ''} ${edu.field_of_study ? `in ${edu.field_of_study}` : ''}`.trim() || 'Education'}
            subtitle={`${edu.institution}${edu.location ? ` • ${edu.location}` : ''}`}
            meta={[
                edu.graduation_date && `Graduated: ${edu.graduation_date}`,
                edu.gpa && `GPA: ${edu.gpa}`
            ].filter(Boolean)}
            tags={edu.relevant_coursework}
            importance={edu.importance}
            highlights={edu.honors}
            onEdit={() => handleEdit(edu)}
            onDelete={() => handleDelete(edu.id)}
        />
    );

    return (
        <div className="section-container">
            <div className="section-header">
                <h2 className="section-title">Education</h2>
                <button className="add-button" onClick={handleAdd}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    Add Education
                </button>
            </div>

            {educationList.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
                            <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
                        </svg>
                    </div>
                    <h3 className="empty-state-title">No education entries yet</h3>
                    <p className="empty-state-description">Add your educational background</p>
                    <button className="add-button" onClick={handleAdd}>Add Your First Education</button>
                </div>
            ) : (
                <div className="items-grid">
                    {educationList.map(renderCard)}
                </div>
            )}

            {showModal && (
                <AddEditModal
                    title={editItem ? 'Edit Education' : 'Add Education'}
                    fields={educationFields}
                    initialData={editItem || {}}
                    onSave={handleSave}
                    onClose={() => setShowModal(false)}
                    loading={loading}
                />
            )}
        </div>
    );
}
