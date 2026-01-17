import React, { useState } from 'react';
import { profileApi } from '../../../services/api';
import AddEditModal from '../shared/AddEditModal';
import ItemCard from '../shared/ItemCard';

const skillFields = [
    { name: 'category', label: 'Category', type: 'select', required: true, options: [
        { value: 'frontend', label: 'Frontend Development' },
        { value: 'backend', label: 'Backend Development' },
        { value: 'database', label: 'Database' },
        { value: 'mobile', label: 'Mobile Development' },
        { value: 'devops', label: 'DevOps & Tools' },
        { value: 'testing', label: 'Testing & QA' },
        { value: 'cloud', label: 'Cloud Platforms' },
        { value: 'ai_ml', label: 'AI & ML Tools' },
        { value: 'tools', label: 'Development Tools' },
        { value: 'sap', label: 'SAP Skills' },
        { value: 'methodologies', label: 'Methodologies' },
        { value: 'soft_skills', label: 'Soft Skills' },
        { value: 'other', label: 'Other' }
    ]},
    { name: 'name', label: 'Skill Name', type: 'text', required: true, placeholder: 'React.js' },
    { name: 'proficiency_text', label: 'Proficiency Level', type: 'select', options: [
        { value: 'Advanced', label: 'Advanced - Strong skills, daily use' },
        { value: 'Proficient', label: 'Proficient - Good working knowledge' },
        { value: 'Familiar', label: 'Familiar - Basic understanding' },
        { value: 'Learning', label: 'Learning - Currently studying' },
        { value: 'Planned', label: 'Planned - Future learning' }
    ]},
    { name: 'notes', label: 'Notes (optional)', type: 'text', placeholder: 'e.g., 5+ projects' },
    { name: 'description', label: 'Description (for soft skills)', type: 'textarea', placeholder: 'Describe how you use this skill...' }
];

export default function Skills({ profile, onRefresh }) {
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [loading, setLoading] = useState(false);

    const skills = profile?.skills || [];

    const handleAdd = () => {
        setEditItem(null);
        setShowModal(true);
    };

    const handleEdit = (item) => {
        setEditItem(item);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this skill?')) return;
        setLoading(true);
        try {
            await profileApi.deleteSkill(id);
            onRefresh('skills');
        } catch (err) {
            alert('Failed to delete skill');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (data) => {
        setLoading(true);
        try {
            if (editItem) {
                await profileApi.updateSkill(editItem.id, data);
            } else {
                await profileApi.addSkill(data);
            }
            setShowModal(false);
            onRefresh('skills');
        } catch (err) {
            alert('Failed to save skill');
        } finally {
            setLoading(false);
        }
    };

    // Group skills by category
    const groupedSkills = skills.reduce((acc, skill) => {
        const category = skill.category || 'other';
        if (!acc[category]) {
            acc[category] = [];
        }
        acc[category].push(skill);
        return acc;
    }, {});

    const categoryLabels = {
        frontend: 'Frontend Development',
        backend: 'Backend Development',
        database: 'Database',
        mobile: 'Mobile Development',
        devops: 'DevOps & Tools',
        testing: 'Testing & QA',
        cloud: 'Cloud Platforms',
        ai_ml: 'AI & ML Tools',
        tools: 'Development Tools',
        sap: 'SAP Skills',
        methodologies: 'Methodologies',
        soft_skills: 'Soft Skills',
        other: 'Other'
    };

    return (
        <div className="section-container">
            <div className="section-header">
                <h2 className="section-title">Skills</h2>
                <button className="add-button" onClick={handleAdd}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    Add Skill
                </button>
            </div>

            {skills.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
                        </svg>
                    </div>
                    <h3 className="empty-state-title">No skills added yet</h3>
                    <p className="empty-state-description">Add your technical and professional skills</p>
                    <button className="add-button" onClick={handleAdd}>Add Your First Skill</button>
                </div>
            ) : (
                <div className="skills-by-category">
                    {Object.entries(groupedSkills).map(([category, categorySkills]) => (
                        <div key={category} className="skill-category-section">
                            <h3 className="category-title">{categoryLabels[category] || category}</h3>
                            <div className="items-grid">
                                {categorySkills.map((skill) => (
                                    <ItemCard
                                        key={skill.id}
                                        title={skill.name}
                                        subtitle={skill.proficiency_text || 'Proficient'}
                                        details={skill.notes}
                                        onEdit={() => handleEdit(skill)}
                                        onDelete={() => handleDelete(skill.id)}
                                    />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showModal && (
                <AddEditModal
                    title={editItem ? 'Edit Skill' : 'Add Skill'}
                    fields={skillFields}
                    initialData={editItem || { category: 'frontend', proficiency_text: 'Proficient' }}
                    onSave={handleSave}
                    onClose={() => setShowModal(false)}
                    loading={loading}
                />
            )}
        </div>
    );
}
