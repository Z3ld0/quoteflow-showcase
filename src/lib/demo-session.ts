export const demoActors = ['owner','owner_review','customer','coordinator','estimator'] as const;
export type DemoActor = typeof demoActors[number];
export function activeDemoActor(value: string | undefined, enabled: boolean): DemoActor {
  return enabled && demoActors.some(actor=>actor===value) ? value as DemoActor : 'owner';
}
export function demoCookieName(actor: DemoActor): string | undefined {
  return actor==='owner'?undefined:`qf-demo-${actor}-auth`;
}
