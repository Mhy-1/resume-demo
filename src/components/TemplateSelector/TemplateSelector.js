import { useState, useEffect } from 'react';
import { templateApi } from '../../services/api';
import './TemplateSelector.css';

/**
 * TemplateSelector Component
 * Displays available resume templates and allows users to select one
 *
 * @param {Object} props
 * @param {string} props.selectedTemplate - Currently selected template name
 * @param {function} props.onChange - Callback when template is selected (templateName) => void
 * @param {string} props.className - Additional CSS classes
 */
export default function TemplateSelector({ selectedTemplate, onChange, className = '' }) {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchTemplates();
    }, []);

    const fetchTemplates = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await templateApi.getTemplates();
            setTemplates(data);
        } catch (err) {
            console.error('Error fetching templates:', err);
            setError(err.message || 'Failed to load templates');
            // Set default templates as fallback
            setTemplates([
                {
                    name: 'professional',
                    displayName: 'Professional',
                    description: 'Clean and traditional layout suitable for corporate environments',
                    preview: null
                },
                {
                    name: 'modern',
                    displayName: 'Modern',
                    description: 'Contemporary design with accent colors and modern typography',
                    preview: null
                },
                {
                    name: 'creative',
                    displayName: 'Creative',
                    description: 'Eye-catching design for creative industries and portfolios',
                    preview: null
                }
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleTemplateSelect = (templateName) => {
        if (onChange) {
            onChange(templateName);
        }
    };

    if (loading) {
        return (
            <div className={`template-selector ${className}`}>
                <div className="template-selector-loading">
                    <div className="spinner"></div>
                    <span>Loading templates...</span>
                </div>
            </div>
        );
    }

    if (error && templates.length === 0) {
        return (
            <div className={`template-selector ${className}`}>
                <div className="template-selector-error">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 11H9V9h2v4zm0-5H9V6h2v2z"/>
                    </svg>
                    <span>{error}</span>
                </div>
            </div>
        );
    }

    return (
        <div className={`template-selector ${className}`}>
            <div className="template-selector-header">
                <h3 className="template-selector-title">Choose Template</h3>
                <p className="template-selector-description">
                    Select a resume template that best matches your style
                </p>
            </div>

            <div className="template-grid">
                {templates.map((template) => (
                    <div
                        key={template.name}
                        className={`template-card ${
                            selectedTemplate === template.name ? 'selected' : ''
                        }`}
                        onClick={() => handleTemplateSelect(template.name)}
                        role="button"
                        tabIndex={0}
                        onKeyPress={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                handleTemplateSelect(template.name);
                            }
                        }}
                    >
                        {selectedTemplate === template.name && (
                            <div className="template-card-badge">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                                    <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm1 10.5L5.5 8l.707-.707L8 9.086l3.793-3.793.707.707L9 11.5z"/>
                                </svg>
                                <span>Selected</span>
                            </div>
                        )}

                        <div className="template-card-preview">
                            {template.preview ? (
                                <img
                                    src={template.preview}
                                    alt={`${template.displayName || template.name} template preview`}
                                    className="template-preview-image"
                                />
                            ) : (
                                <div className="template-preview-placeholder">
                                    <svg width="48" height="48" viewBox="0 0 48 48" fill="currentColor">
                                        <path d="M12 6h24a2 2 0 012 2v32a2 2 0 01-2 2H12a2 2 0 01-2-2V8a2 2 0 012-2zm4 6v2h16v-2H16zm0 6v2h16v-2H16zm0 6v2h12v-2H16z"/>
                                    </svg>
                                </div>
                            )}
                        </div>

                        <div className="template-card-content">
                            <h4 className="template-card-name">
                                {template.displayName || template.name}
                            </h4>
                            <p className="template-card-description">
                                {template.description || 'A professional resume template'}
                            </p>
                        </div>
                    </div>
                ))}
            </div>

            {error && templates.length > 0 && (
                <div className="template-selector-warning">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M8 1L1 14h14L8 1zm1 10H7v2h2v-2zm0-6H7v5h2V5z"/>
                    </svg>
                    <span>Using default templates: {error}</span>
                </div>
            )}
        </div>
    );
}
