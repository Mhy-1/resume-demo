import React, { useState } from 'react';
import { profileApi } from '../../../services/api';
import AddEditModal from '../shared/AddEditModal';
import ItemCard from '../shared/ItemCard';

const projectFields = [
    { name: 'name', label: 'Project Name', type: 'text', required: true, placeholder: 'E-commerce Platform' },
    { name: 'type', label: 'Project Type', type: 'select', options: [
        { value: 'personal', label: 'Personal' },
        { value: 'professional', label: 'Professional' },
        { value: 'academic', label: 'Academic' },
        { value: 'open-source', label: 'Open Source' }
    ]},
    { name: 'role', label: 'Your Role', type: 'text', placeholder: 'Lead Developer' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Brief description of the project...' },
    { name: 'technologies', label: 'Technologies', type: 'tags', placeholder: 'Add technology...' },
    { name: 'url', label: 'Live URL', type: 'url', placeholder: 'https://project.com' },
    { name: 'github_url', label: 'GitHub URL', type: 'url', placeholder: 'https://github.com/user/project' },
    { name: 'start_date', label: 'Start Date', type: 'month', placeholder: '2023-01' },
    { name: 'end_date', label: 'End Date', type: 'month', placeholder: '2023-12' },
    { name: 'highlights', label: 'Key Highlights', type: 'list', placeholder: 'Add highlight...' },
    { name: 'skills_tags', label: 'Skills Tags', type: 'tags', placeholder: 'Add skill tag...' },
    { name: 'importance', label: 'Importance', type: 'importance' }
];

export default function Projects({ profile, onRefresh }) {
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [loading, setLoading] = useState(false);

    const projects = profile?.projects || [];

    const handleAdd = () => {
        setEditItem(null);
        setShowModal(true);
    };

    const handleEdit = (item) => {
        setEditItem(item);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this project?')) return;
        setLoading(true);
        try {
            await profileApi.deleteProject(id);
            onRefresh('projects');
        } catch (err) {
            alert('Failed to delete project');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (data) => {
        setLoading(true);
        try {
            if (editItem) {
                await profileApi.updateProject(editItem.id, data);
            } else {
                await profileApi.addProject(data);
            }
            setShowModal(false);
            onRefresh('projects');
        } catch (err) {
            alert('Failed to save project');
        } finally {
            setLoading(false);
        }
    };

    const formatDateRange = (start, end) => {
        if (!start) return '';
        const startStr = start;
        const endStr = end || 'Present';
        return `${startStr} - ${endStr}`;
    };

    const renderCard = (project) => (
        <ItemCard
            key={project.id}
            title={project.name}
            subtitle={`${project.type || 'Personal'} Project${project.role ? ` • ${project.role}` : ''}`}
            meta={[
                formatDateRange(project.start_date, project.end_date)
            ].filter(Boolean)}
            description={project.description}
            tags={project.technologies}
            importance={project.importance}
            highlights={project.highlights}
            links={{ url: project.url, github: project.github_url }}
            onEdit={() => handleEdit(project)}
            onDelete={() => handleDelete(project.id)}
        />
    );

    return (
        <div className="section-container">
            <div className="section-header">
                <h2 className="section-title">Projects</h2>
                <button className="add-button" onClick={handleAdd}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    Add Project
                </button>
            </div>

            {projects.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <polyline points="16 18 22 12 16 6"></polyline>
                            <polyline points="8 6 2 12 8 18"></polyline>
                        </svg>
                    </div>
                    <h3 className="empty-state-title">No projects yet</h3>
                    <p className="empty-state-description">Showcase your best work by adding projects</p>
                    <button className="add-button" onClick={handleAdd}>Add Your First Project</button>
                </div>
            ) : (
                <div className="items-grid">
                    {projects.map(renderCard)}
                </div>
            )}

            {showModal && (
                <AddEditModal
                    title={editItem ? 'Edit Project' : 'Add Project'}
                    fields={projectFields}
                    initialData={editItem || { type: 'personal' }}
                    onSave={handleSave}
                    onClose={() => setShowModal(false)}
                    loading={loading}
                />
            )}
        </div>
    );
}
