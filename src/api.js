let onUnauthorized = null

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

export class ApiError extends Error {
  constructor(status, message, errors = null) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

export async function api(path, { method = 'GET', body, token, skipUnauthorized = false } = {}) {
  const headers = { Accept: 'application/json' }
  const activeToken = token ?? localStorage.getItem('auth_token')

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (activeToken) {
    headers['Authorization'] = `Bearer ${activeToken}`
  }

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) {
    return null
  }

  const contentType = res.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await res.json() : null

  if (!res.ok) {
    if (res.status === 401 && !skipUnauthorized && onUnauthorized) {
      onUnauthorized()
    }

    let message = data?.message || `Request failed (${res.status}).`
    if (res.status === 422 && data?.errors) {
      const flat = Object.values(data.errors).flat()
      if (flat.length) message = flat.join(' ')
    }

    throw new ApiError(res.status, message, data?.errors ?? null)
  }

  return data
}