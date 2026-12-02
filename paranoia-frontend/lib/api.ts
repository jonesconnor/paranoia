export async function apiRequest(path: string, body?: unknown) {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "")
  if (!base) throw new Error("The sharing service is not configured. Contact the administrator.")
  let response: Response
  try {
    response = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    // Never retry a consume automatically: its response may have been lost after deletion.
    throw new Error("The service could not be reached. If you were revealing a secret, the link may already have been consumed. Ask the sender for a new link.")
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error("This link has expired, has already been used for a reveal, or is invalid. Ask the sender for a new link.")
    if (response.status === 429) throw new Error("Too many requests. Please wait before trying again.")
    throw new Error("The sharing service could not complete this request. Please contact the administrator.")
  }
  return response.json()
}
