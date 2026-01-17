import React, { useState } from 'react';
import { exportApi } from '../../services/api';
import './ExportImport.css';

export default function ExportImport() {
    const [importFile, setImportFile] = useState(null);
    const [importPreview, setImportPreview] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);

    const handleExportProfile = async () => {
        try {
            setLoading(true);
            setError(null);
            setMessage(null);

            const blob = await exportApi.exportProfile();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `profile-export-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

            setMessage('Profile exported successfully!');
        } catch (err) {
            setError('Failed to export profile');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.name.endsWith('.json')) {
            setError('Please select a valid JSON file');
            return;
        }

        setImportFile(file);
        setError(null);

        // Read file for preview
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);
                setImportPreview(data);
            } catch (err) {
                setError('Invalid JSON file format');
                setImportFile(null);
            }
        };
        reader.readAsText(file);
    };

    const handleImportProfile = async () => {
        if (!importFile) {
            setError('Please select a file to import');
            return;
        }

        try {
            setLoading(true);
            setError(null);
            setMessage(null);

            const response = await exportApi.importProfile(importFile);
            setMessage(`Profile imported successfully! ${response.data.imported_count || 0} items imported.`);
            setImportFile(null);
            setImportPreview(null);

            // Clear file input
            const fileInput = document.getElementById('import-file-input');
            if (fileInput) fileInput.value = '';
        } catch (err) {
            setError(err.message || 'Failed to import profile');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleCancelImport = () => {
        setImportFile(null);
        setImportPreview(null);
        setError(null);
        setMessage(null);

        const fileInput = document.getElementById('import-file-input');
        if (fileInput) fileInput.value = '';
    };

    const countItems = (importData) => {
        if (!importData) return 0;
        // Check if data is nested under 'data' key (export format)
        const data = importData.data || importData;
        let count = 0;
        ['certifications', 'experience', 'projects', 'education', 'skills', 'awards', 'languages'].forEach(key => {
            if (data[key] && Array.isArray(data[key])) {
                count += data[key].length;
            }
        });
        return count;
    };

    return (
        <div className="export-import-container">
            <div className="export-import-header">
                <h2 className="export-import-title">Export & Import Profile</h2>
                <p className="export-import-subtitle">
                    Backup your profile data or migrate to another system
                </p>
            </div>

            {message && (
                <div className="success-message">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    {message}
                </div>
            )}

            {error && (
                <div className="error-message">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {error}
                </div>
            )}

            <div className="export-import-sections">
                {/* Export Section */}
                <div className="section-card">
                    <div className="section-icon export">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="17 8 12 3 7 8" />
                            <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                    </div>
                    <h3 className="section-title">Export Profile</h3>
                    <p className="section-description">
                        Download your complete profile data as a JSON file.
                        This includes all your certifications, experience, projects, education, skills, awards, and languages.
                    </p>
                    <div className="section-features">
                        <div className="feature-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Complete profile backup</span>
                        </div>
                        <div className="feature-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>JSON format for compatibility</span>
                        </div>
                        <div className="feature-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Easy data migration</span>
                        </div>
                    </div>
                    <button
                        className="export-button"
                        onClick={handleExportProfile}
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <div className="spinner"></div>
                                Exporting...
                            </>
                        ) : (
                            <>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="17 8 12 3 7 8" />
                                    <line x1="12" y1="3" x2="12" y2="15" />
                                </svg>
                                Export Profile
                            </>
                        )}
                    </button>
                </div>

                {/* Import Section */}
                <div className="section-card">
                    <div className="section-icon import">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                    </div>
                    <h3 className="section-title">Import Profile</h3>
                    <p className="section-description">
                        Upload a previously exported JSON file to restore your profile data.
                        This will merge with your existing data.
                    </p>
                    <div className="section-features">
                        <div className="feature-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Quick profile restoration</span>
                        </div>
                        <div className="feature-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Preview before importing</span>
                        </div>
                        <div className="feature-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Merges with existing data</span>
                        </div>
                    </div>

                    <div className="file-upload-area">
                        <input
                            id="import-file-input"
                            type="file"
                            accept=".json"
                            onChange={handleFileSelect}
                            className="file-input"
                        />
                        <label htmlFor="import-file-input" className="file-label">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="17 8 12 3 7 8" />
                                <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                            <span>{importFile ? importFile.name : 'Choose JSON file'}</span>
                        </label>
                    </div>

                    {importPreview && (
                        <div className="import-preview">
                            <h4 className="preview-subtitle">Import Preview</h4>
                            <div className="preview-stats">
                                <div className="preview-stat">
                                    <span className="preview-stat-label">Total Items</span>
                                    <span className="preview-stat-value">{countItems(importPreview)}</span>
                                </div>
                                {(importPreview.data?.personalInfo || importPreview.personalInfo) && (
                                    <div className="preview-stat">
                                        <span className="preview-stat-label">Personal Info</span>
                                        <span className="preview-stat-value">
                                            {(importPreview.data?.personalInfo?.name || importPreview.personalInfo?.name) || 'Included'}
                                        </span>
                                    </div>
                                )}
                            </div>
                            <div className="preview-sections">
                                {Object.entries(importPreview.data || importPreview).map(([key, value]) => {
                                    if (Array.isArray(value) && value.length > 0) {
                                        return (
                                            <div key={key} className="preview-section-item">
                                                <span className="preview-section-name">
                                                    {key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1')}
                                                </span>
                                                <span className="preview-section-count">{value.length}</span>
                                            </div>
                                        );
                                    }
                                    return null;
                                })}
                            </div>
                        </div>
                    )}

                    <div className="import-actions">
                        {importFile && (
                            <button
                                className="cancel-button"
                                onClick={handleCancelImport}
                                disabled={loading}
                            >
                                Cancel
                            </button>
                        )}
                        <button
                            className="import-button"
                            onClick={handleImportProfile}
                            disabled={!importFile || loading}
                        >
                            {loading ? (
                                <>
                                    <div className="spinner"></div>
                                    Importing...
                                </>
                            ) : (
                                <>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                        <polyline points="7 10 12 15 17 10" />
                                        <line x1="12" y1="15" x2="12" y2="3" />
                                    </svg>
                                    Import Profile
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
