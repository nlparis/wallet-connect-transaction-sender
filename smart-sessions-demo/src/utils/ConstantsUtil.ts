const projectId = process.env["NEXT_PUBLIC_PROJECT_ID"];
if (!projectId) {
  throw new Error(
    "NEXT_PUBLIC_PROJECT_ID is not set. Create .env.local in smart-sessions-demo (for example: cp .env.example .env.local) and set NEXT_PUBLIC_PROJECT_ID to your Reown project id.",
  );
}

export const ConstantsUtil = {
  ProjectId: projectId,
};
