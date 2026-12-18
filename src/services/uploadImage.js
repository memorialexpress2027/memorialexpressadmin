import api from './api.js';

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  if (!file.type.startsWith('image/')) {
    return 'Please select a valid image file (JPEG, PNG, WebP, etc.).';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image size exceeds 20MB. Please choose a smaller photo.';
  }
  return '';
}

export async function uploadImageFile(file, onProgress) {
  const formData = new FormData();
  formData.append('file', file);
  const config = {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.min(95, Math.round((event.loaded * 90) / event.total)));
      }
    },
  };

  let response;
  try {
    response = await api.post('/upload/image', formData, config);
  } catch (errPrimary) {
    console.warn('[uploadImageFile] /upload/image failed, attempting fallback /upload endpoint:', errPrimary);
    response = await api.post('/upload', formData, config);
  }

  const uploadedUrl =
    response?.data?.secure_url ||
    response?.data?.fileUrl ||
    response?.data?.url;

  if (!uploadedUrl) {
    throw new Error('Upload succeeded on server, but no valid image URL was returned.');
  }
  return uploadedUrl;
}

export function normalizeImageList(source, max = 5) {
  const list = [];
  const push = (url) => {
    if (typeof url === 'string' && url.trim() && !list.includes(url.trim())) {
      list.push(url.trim());
    }
  };
  if (Array.isArray(source?.images)) source.images.forEach(push);
  push(source?.imageUrl);
  push(source?.image);
  return list.slice(0, max);
}
