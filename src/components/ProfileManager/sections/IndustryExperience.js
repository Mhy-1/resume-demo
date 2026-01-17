import React, { useState } from 'react';
import { profileApi } from '../../../services/api';
import AddEditModal from '../shared/AddEditModal';
import ItemCard from '../shared/ItemCard';

const industryFields = [
    { name: 'domain', label: 'Industry/Domain Name', type: 'text', required: true, placeholder: 'e.g., E-Commerce, Healthcare, Aviation, ERP/SAP' },
    { name: 'experience_level', label: 'Experience Level', type: 'select', options: [
        { value: 'Professional', label: 'Professional - Full-time paid work' },
        { value: 'Freelance', label: 'Freelance - Contract/freelance work' },
        { value: 'Project', label: 'Project - Personal/academic projects' },
        { value: 'Consulting', label: 'Consulting - Advisory work' },
        { value: 'Internship', label: 'Internship - Training program' },
        { value: 'Volunteer', label: 'Volunteer - Volunteer work' }
    ]},
    { name: 'projects_notes', label: 'Projects & Notes', type: 'textarea', placeholder: 'Describe projects and experience in this industry...' }
];

const domainLabels = {
    healthcare: 'Healthcare & Medical',
    aviation: 'Aviation & Aerospace',
    finance: 'Finance & Banking',
    retail: 'Retail & E-commerce',
    manufacturing: 'Manufacturing',
    energy: 'Energy & Utilities',
    education: 'Education & EdTech',
    government: 'Government & Public Sector',
    logistics: 'Logistics & Supply Chain',
    real_estate: 'Real Estate & Construction',
    telecommunications: 'Telecommunications',
    media: 'Media & Entertainment',
    hospitality: 'Hospitality & Tourism',
    agriculture: 'Agriculture & Food',
    automotive: 'Automotive',
    insurance: 'Insurance',
    legal: 'Legal & Compliance',
    nonprofit: 'Non-profit & NGO',
    other: 'Other'
};

export default function IndustryExperience({ profile, onRefresh }) {
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [loading, setLoading] = useState(false);

    const industryExperience = profile?.industryExperience || [];

    const handleAdd = () => {
        setEditItem(null);
        setShowModal(true);
    };

    const handleEdit = (item) => {
        setEditItem(item);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this industry experience?')) return;
        setLoading(true);
        try {
            await profileApi.deleteIndustryExperience(id);
            onRefresh('industryExperience');
        } catch (err) {
            alert('Failed to delete industry experience');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (data) => {
        setLoading(true);
        try {
            if (editItem) {
                await profileApi.updateIndustryExperience(editItem.id, data);
            } else {
                await profileApi.addIndustryExperience(data);
            }
            setShowModal(false);
            onRefresh('industryExperience');
        } catch (err) {
            alert('Failed to save industry experience');
        } finally {
            setLoading(false);
        }
    };

    const renderCard = (industry) => (
        <ItemCard
            key={industry.id}
            title={domainLabels[industry.domain] || industry.domain}
            subtitle={industry.experience_level || 'Professional'}
            description={industry.projects_notes}
            onEdit={() => handleEdit(industry)}
            onDelete={() => handleDelete(industry.id)}
        />
    );

    return (
        <div className="section-container">
            <div className="section-header">
                <h2 className="section-title">Industry Experience</h2>
                <button className="add-button" onClick={handleAdd}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    Add Industry
                </button>
            </div>

            {industryExperience.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M2 20h20"></path>
                            <path d="M5 20V8.2c0-1.12 0-1.68.218-2.108a2 2 0 0 1 .874-.874C6.52 5 7.08 5 8.2 5h7.6c1.12 0 1.68 0 2.108.218a2 2 0 0 1 .874.874C19 6.52 19 7.08 19 8.2V20"></path>
                            <path d="M12 5V2"></path>
                            <path d="M9 9h6"></path>
                            <path d="M9 13h6"></path>
                            <path d="M9 17h6"></path>
                        </svg>
                    </div>
                    <h3 className="empty-state-title">No industry experience yet</h3>
                    <p className="empty-state-description">Add industries and domains you have experience working in</p>
                    <button className="add-button" onClick={handleAdd}>Add Your First Industry</button>
                </div>
            ) : (
                <div className="items-grid">
                    {industryExperience.map(renderCard)}
                </div>
            )}

            {showModal && (
                <AddEditModal
                    title={editItem ? 'Edit Industry Experience' : 'Add Industry Experience'}
                    fields={industryFields}
                    initialData={editItem || { experience_level: 'Professional' }}
                    onSave={handleSave}
                    onClose={() => setShowModal(false)}
                    loading={loading}
                />
            )}
        </div>
    );
}
