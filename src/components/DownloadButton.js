import React from "react";

export default function DownloadButton({ markdown }) {
    const downloadResume = async () => {
        try {
            // For demo: Create a text file download since we don't have a backend
            // In production, this would convert markdown to DOCX
            const blob = new Blob([markdown], { type: 'text/markdown' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", "resume.md");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Failed to download resume:", error);
        }
    };

    return <button onClick={downloadResume}>Download Resume</button>;
}
