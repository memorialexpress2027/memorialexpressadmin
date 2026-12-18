import React, { useRef, useState } from 'react';
import { uploadImageFile, validateImageFile } from '../../services/uploadImage.js';

export default function MultiImageUpload({
  label,
  images = [],
  onChange,
  max = 5,
  hint,
  compact = false,
  lang = 'en',
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const isEs = lang === 'es';
  const remaining = Math.max(0, max - images.length);
  const isUploading = uploadingCount > 0;
  const canAdd = remaining > 0 && !isUploading;

  const handleFiles = async (fileList) => {
    setError('');
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const slots = Math.max(0, max - imagesRef.current.length);
    if (slots === 0) {
      setError(isEs ? `Máximo ${max} fotos.` : `You can upload up to ${max} photos.`);
      return;
    }

    const accepted = files.slice(0, slots);
    if (files.length > slots) {
      setError(
        isEs
          ? `Solo se agregaron ${slots} foto(s); el límite es ${max}.`
          : `Only ${slots} photo(s) were added — the limit is ${max}.`
      );
    }

    setUploadingCount(accepted.length);
    let current = [...imagesRef.current];
    for (const file of accepted) {
      const validationError = validateImageFile(file);
      if (validationError) {
        setError(`${file.name}: ${validationError}`);
        setUploadingCount((c) => c - 1);
        continue;
      }
      try {
        setProgress(5);
        const url = await uploadImageFile(file, setProgress);
        current = [...current, url].slice(0, max);
        onChange?.(current);
      } catch (err) {
        console.error('[MultiImageUpload] Upload failed:', err);
        setError(
          err?.response?.data?.message ||
            err?.userMessage ||
            err?.message ||
            (isEs ? 'No se pudo subir la imagen.' : 'Failed to upload image.')
        );
      } finally {
        setUploadingCount((c) => c - 1);
      }
    }
    setProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemove = (idx) => {
    onChange?.(images.filter((_, i) => i !== idx));
  };

  const handleMakeCover = (idx) => {
    if (idx === 0) return;
    const next = [...images];
    const [picked] = next.splice(idx, 1);
    onChange?.([picked, ...next]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (canAdd) handleFiles(e.dataTransfer.files);
  };

  const openPicker = () => {
    if (canAdd) fileInputRef.current?.click();
  };

  return (
    <div className={`multi-image-upload ${compact ? 'compact' : ''}`}>
      {label && (
        <div className="multi-image-header">
          <span className="form-label multi-image-label">{label}</span>
          <span className="multi-image-count" aria-live="polite">
            {images.length}/{max} {isEs ? 'fotos' : 'photos'}
          </span>
        </div>
      )}

      <div className="multi-image-grid">
        {images.map((url, idx) => (
          <div key={url} className="multi-image-tile">
            <img
              src={url}
              alt={isEs ? `Foto ${idx + 1}` : `Photo ${idx + 1}`}
              className="multi-image-img"
            />
            {idx === 0 && (
              <span className="multi-image-cover-badge">{isEs ? 'Portada' : 'Cover'}</span>
            )}
            <div className="multi-image-actions">
              {idx !== 0 && (
                <button
                  type="button"
                  className="multi-image-action"
                  onClick={() => handleMakeCover(idx)}
                  aria-label={isEs ? `Usar foto ${idx + 1} como portada` : `Set photo ${idx + 1} as cover`}
                >
                  {isEs ? 'Portada' : 'Cover'}
                </button>
              )}
              <button
                type="button"
                className="multi-image-action remove"
                onClick={() => handleRemove(idx)}
                aria-label={isEs ? `Eliminar foto ${idx + 1}` : `Remove photo ${idx + 1}`}
              >
                ✕
              </button>
            </div>
          </div>
        ))}

        {isUploading && (
          <div className="multi-image-tile multi-image-uploading" aria-live="polite">
            <div className="multi-image-spinner" />
            <span>{progress > 0 ? `${progress}%` : isEs ? 'Subiendo…' : 'Uploading…'}</span>
          </div>
        )}

        {remaining > 0 && !isUploading && (
          <div
            className={`multi-image-tile multi-image-add ${isDragging ? 'dragging' : ''}`}
            role="button"
            tabIndex={0}
            onClick={openPicker}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPicker();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            aria-label={isEs ? `Agregar fotos (quedan ${remaining})` : `Add photos (${remaining} remaining)`}
          >
            <span className="multi-image-plus" aria-hidden="true">+</span>
            <span className="multi-image-add-text">
              {isEs ? 'Agregar foto' : 'Add photo'}
            </span>
            <span className="multi-image-add-sub">
              {isEs ? `${remaining} restante(s)` : `${remaining} left`}
            </span>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => handleFiles(e.target.files)}
        style={{ display: 'none' }}
        disabled={!canAdd}
      />

      {hint && !error && <div className="form-hint">{hint}</div>}
      {error && (
        <div className="form-error multi-image-error" role="alert">
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}
