// 构建时环境变量统一出口
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
export const API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT) || 30000
export const DEFAULT_PAGE_SIZE = Number(import.meta.env.VITE_DEFAULT_PAGE_SIZE) || 20
export const BASE_URL = import.meta.env.BASE_URL || '/'
export const ENABLE_DEV_LOGIN = import.meta.env.VITE_ENABLE_DEV_LOGIN === 'true'
