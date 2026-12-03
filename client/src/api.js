import axios from 'axios'

export const apiEnabled = Boolean(import.meta.env.VITE_API_URL)
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sakura-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function apiError(error) {
  return error.response?.data?.message || error.message || 'Something went wrong. Please try again.'
}
