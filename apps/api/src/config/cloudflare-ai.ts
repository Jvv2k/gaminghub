export interface CloudflareAiBinding {
  run(
    model: string,
    inputs: Record<string, unknown>,
  ): Promise<{ response?: string } | Record<string, unknown>>;
}

let activeCloudflareAi: CloudflareAiBinding | null = null;

export function setCloudflareAiBinding(binding: unknown): void {
  if (
    binding &&
    typeof binding === 'object' &&
    'run' in binding &&
    typeof (binding as { run?: unknown }).run === 'function'
  ) {
    activeCloudflareAi = binding as CloudflareAiBinding;
  } else {
    activeCloudflareAi = null;
  }
}

export function getCloudflareAiBinding(): CloudflareAiBinding | null {
  return activeCloudflareAi;
}
