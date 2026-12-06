import { cleanHandle, codeFor, postText, VerifyError } from "@/lib/verify";

export async function POST(req: Request) {
  try {
    const { handle } = (await req.json()) as { handle?: string };
    const h = cleanHandle(handle ?? "");
    return Response.json({ handle: h, code: codeFor(h), text: postText(h) });
  } catch (e) {
    const status = e instanceof VerifyError ? 422 : 500;
    return Response.json({ error: e instanceof Error ? e.message : "Something went wrong" }, { status });
  }
}
