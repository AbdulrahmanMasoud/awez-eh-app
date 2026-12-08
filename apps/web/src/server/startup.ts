/*
 * The production start-up check (docs/DEPLOY.md, DECISIONS 107). Next.js only logs an error
 * thrown by the instrumentation hook and keeps the process up, serving nothing; a container that
 * looks alive but answers no page is worse than one that stops. So this stops the process itself,
 * and Docker or Dokploy show the reason in the container's log.
 */

interface Exit {
  write: (message: string) => void;
  exit: (code: number) => void;
}

const processExit: Exit = {
  write: (message) => {
    console.error(message);
  },
  exit: (code) => process.exit(code),
};

export function stopUnlessConfigured(problems: readonly string[], { write, exit }: Exit = processExit): void {
  if (problems.length === 0) {
    return;
  }

  write(`The site cannot start:\n- ${problems.join('\n- ')}\nSee docs/DEPLOY.md.`);
  exit(1);
}
