const outcomes = [
  "Visible Progress",
  "No Visible Change",
  "Possible Damage",
  "Cannot Compare",
];
export async function compare(previous, current) {
  const { VISION_AUTHORIZED, VISION_URL, VISION_TOKEN, VISION_MODEL } =
    process.env;
  if (
    VISION_AUTHORIZED !== "yes" ||
    !VISION_URL?.startsWith("https://") ||
    !VISION_MODEL ||
    !VISION_TOKEN
  )
    throw Error(
      "Vision processing is not authorised or configured. Continue with manual review.",
    );
  const promptVersion = "weekly-1";
  const prompt =
    "Compare earlier and later construction photos. Check lighting, blur, matching viewpoint and usable evidence first. If uncertain or mismatched choose Cannot Compare. Never infer percentages, completion or payments. Return JSON with result exactly one of " +
    outcomes.join(", ") +
    ", confidence number 0 to 1, and string fields reasons, changes, quality, retake.";
  const response = await fetch(VISION_URL, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(45000),
    headers: {
      Authorization: "Bearer " + VISION_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: VISION_MODEL,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            ...[previous, current].map((x) => ({
              type: "image_url",
              image_url: { url: x.photo },
            })),
          ],
        },
      ],
    }),
  });
  if (!response.ok) throw Error("Vision service unavailable");
  const raw = await response.json(),
    v = JSON.parse(raw.choices[0].message.content);
  if (
    !outcomes.includes(v.result) ||
    !Number.isFinite(v.confidence) ||
    v.confidence < 0 ||
    v.confidence > 1 ||
    !["changes", "quality", "retake", "reasons"].every(
      (k) => typeof v[k] === "string",
    )
  )
    throw Error("Invalid advisory response");
  return {
    result: v.result,
    confidence: v.confidence,
    changes: v.changes,
    quality: v.quality,
    retake: v.retake,
    reasons: v.reasons,
    model: VISION_MODEL,
    promptVersion,
    previous: previous.id,
    raw,
  };
}
