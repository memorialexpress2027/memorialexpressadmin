import React, { useState, useRef } from 'react';
import api from '../../services/api.js';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB matching backend MAX_IMAGE_SIZE

function isValidImageFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  const hasAllowedExt = ALLOWED_EXTS.some((ext) => name.endsWith(ext));
  return ALLOWED_TYPES.includes(type) || hasAllowedExt;
}

export default function MultiImageUpload({
  photos = [],
  onChange,
  label = '',
  hint = '',
  compact = false,
  maxPhotos = 8,
  lang = 'en',
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const safePhotos = Array.isArray(photos) ? photos.filter(Boolean) : [];
  const remainingSlots = Math.max(0, maxPhotos - safePhotos.length);

  const uploadSingleFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    let response;
    try {
      response = await api.post('/upload/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (errPrimary) {
      response = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }

    const uploadedUrl =
      response?.data?.secure_url ||
      response?.data?.fileUrl ||
      response?.data?.url;

    if (!uploadedUrl) {
      throw new Error('Upload succeeded, but no image URL was returned.');
    }
    return uploadedUrl;
  };

  const handleFiles = async (fileList) => {
    setUploadError('');
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    if (remainingSlots <= 0) {
      setUploadError(
        lang === 'es'
          ? `Máximo de ${maxPhotos} fotos alcanzado.`
          : `Maximum of ${maxPhotos} photos reached.`
      );
      return;
    }

    const errors = [];
    const validFiles = [];

    for (const file of files) {
      if (!isValidImageFile(file)) {
        errors.push(
          lang === 'es'
            ? `"${file.name}": formato no admitido (solo JPG, PNG, WebP).`
            : `"${file.name}": unsupported format (JPG, PNG, WebP only).`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(
          lang === 'es'
            ? `"${file.name}": excede el límite de 5MB.`
            : `"${file.name}": exceeds 5MB limit.`
        );
        continue;
      }
      validFiles.push(file);
    }

    const batch = validFiles.slice(0, remainingSlots);
    if (validFiles.length > remainingSlots) {
      errors.push(
        lang === 'es'
          ? `Solo se agregaron ${remainingSlots} foto(s) (máximo ${maxPhotos}).`
          : `Only ${remainingSlots} photo(s) added (max ${maxPhotos}).`
      );
    }

    if (batch.length === 0) {
      if (errors.length > 0) setUploadError(errors.join(' '));
      return;
    }

    setIsUploading(true);
    setUploadingCount(batch.length);

    try {
      const uploadedUrls = [];
      for (const file of batch) {
        try {
          const url = await uploadSingleFile(file);
          uploadedUrls.push(url);
        } catch (err) {
          const msg =
            err?.response?.data?.message ||
            err?.userMessage ||
            err?.message ||
            'Upload failed';
          errors.push(`"${file.name}": ${Array.isArray(msg) ? msg.join(', ') : msg}`);
        }
      }

      if (uploadedUrls.length > 0 && onChange) {
        onChange([...safePhotos, ...uploadedUrls]);
      }

      if (errors.length > 0) {
        setUploadError(errors.join(' '));
      }
    } finally {
      setIsUploading(false);
      setUploadingCount(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = (indexToRemove) => {
    if (!onChange) return;
    onChange(safePhotos.filter((_, idx) => idx !== indexToRemove));
  };

  const thumbSize = compact ? 52 : 76;

  return (
    <div style={{ width: '100%' }}>
      {label && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: compact ? '6px' : '8px',
          }}
        >
          <label
            style={{
              fontSize: compact ? '12px' : '13px',
              fontWeight: 650,
              color: '#183655',
              margin: 0,
            }}
          >
            {label}
          </label>
          <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>
            {safePhotos.length}/{maxPhotos}
          </span>
        </div>
      )}

      {/* Thumbnail Strip + Add Trigger */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isUploading && remainingSlots > 0) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!isUploading && remainingSlots > 0) {
            handleFiles(e.dataTransfer.files);
          }
        }}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: compact ? '8px' : '10px',
          padding: compact ? '8px' : '12px',
          borderRadius: compact ? '8px' : '10px',
          border: isDragging
            ? '1.5px dashed #183655'
            : '1.5px dashed #cbd5e1',
          backgroundColor: isDragging ? '#eef4f9' : '#f8fafc',
          transition: 'all 0.15s ease',
        }}
      >
        {safePhotos.map((url, idx) => (
          <div
            key={`${url}-${idx}`}
            style={{
              position: 'relative',
              width: `${thumbSize}px`,
              height: `${thumbSize}px`,
              borderRadius: '8px',
              overflow: 'hidden',
              border: idx === 0 && !compact ? '2px solid #183655' : '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              flexShrink: 0,
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
            }}
          >
            <img
              src={url}
              alt={`Photo ${idx + 1}`}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
            {idx === 0 && !compact && (
              <span
                style={{
                  position: 'absolute',
                  left: '3px',
                  bottom: '3px',
                  backgroundColor: 'rgba(24, 54, 85, 0.85)',
                  color: '#ffffff',
                  fontSize: '9px',
                  fontWeight: 700,
                  padding: '1px 5px',
                  borderRadius: '4px',
                  letterSpacing: '0.03em',
                }}
              >
                {lang === 'es' ? 'Principal' : 'Cover'}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleRemove(idx)}
              disabled={isUploading}
              title={lang === 'es' ? 'Eliminar foto' : 'Remove photo'}
              aria-label="Remove photo"
              style={{
                position: 'absolute',
                top: '3px',
                right: '3px',
                width: compact ? '18px' : '20px',
                height: compact ? '18px' : '20px',
                borderRadius: '50%',
                border: 'none',
                backgroundColor: 'rgba(185, 28, 28, 0.9)',
                color: '#ffffff',
                fontSize: compact ? '11px' : '12px',
                fontWeight: 800,
                lineHeight: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isUploading ? 'not-allowed' : 'pointer',
                padding: 0,
              }}
            >
              ×
            </button>
          </div>
        ))}

        {/* Upload Button / Spinner */}
        {isUploading ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: compact ? '6px 10px' : '10px 14px',
              borderRadius: '8px',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#183655',
              fontSize: compact ? '11.5px' : '12.5px',
              fontWeight: 650,
            }}
          >
            <span
              style={{
                width: '14px',
                height: '14px',
                border: '2px solid #cbd5e1',
                borderTopColor: '#183655',
                borderRadius: '50%',
                display: 'inline-block',
                animation: 'spin 0.8s linear infinite',
              }}
            />
            <span>
              {lang === 'es'
                ? `Subiendo ${uploadingCount} foto(s)...`
                : `Uploading ${uploadingCount} photo(s)...`}
            </span>
          </div>
        ) : remainingSlots > 0 ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              height: compact ? `${thumbSize}px` : `${thumbSize}px`,
              padding: compact ? '0 12px' : '0 16px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#183655',
              fontSize: compact ? '12px' : '13px',
              fontWeight: 650,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <span style={{ fontSize: compact ? '14px' : '16px', lineHeight: 1 }}>📷</span>
            <span>
              {safePhotos.length === 0
                ? (lang === 'es' ? '+ Subir Fotos' : '+ Upload Photos')
                : (lang === 'es' ? '+ Agregar Foto' : '+ Add Photo')}
            </span>
          </button>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          style={{ display: 'none' }}
          disabled={isUploading}
        />
      </div>

      {hint && !uploadError && (
        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '5px' }}>
          {hint}
        </div>
      )}

      {uploadError && (
        <div style={{ fontSize: '12px', color: '#dc2626', fontWeight: 600, marginTop: '5px' }}>
          ⚠️ {uploadError}
        </div>
      )}
    </div>
  );
}
