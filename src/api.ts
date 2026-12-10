export async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || `请求失败（${response.status}）`)
  return data as T
}

export const jsonOptions = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
})
