import axios from "axios";

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:5000/api",
  timeout: 90000, // upload + AI feedback can take a while
});

/** Turn any axios error into a message that is safe and useful to show. */
export const getErrorMessage = (err, fallback = "Something went wrong. Please try again.") => {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === "ECONNABORTED") return "The request timed out. Please try again.";
  if (!err.response) return "Cannot reach the server. Check that the backend is running.";
  return fallback;
};

export const uploadResume = (file, role, jobDescription, onProgress) => {
  const formData = new FormData();
  formData.append("resume", file);
  formData.append("role", role);
  if (jobDescription && jobDescription.trim()) formData.append("jobDescription", jobDescription.trim());

  return API.post("/resume/upload", formData, {
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total));
    },
  });
};

export const fetchRoles = () => API.get("/roles");
export const fetchHistory = () => API.get("/resume/history");
export const fetchAnalysis = (id) => API.get(`/resume/${id}`);
export const deleteAnalysis = (id) => API.delete(`/resume/${id}`);

export default API;
