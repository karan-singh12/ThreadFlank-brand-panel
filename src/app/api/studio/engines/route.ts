// Image generation and animation run on the NestJS backend
export async function GET() {
  return Response.json({
    image: ["gemini", "replicate"],
    cooling: [],
    video: true,
  });
}
