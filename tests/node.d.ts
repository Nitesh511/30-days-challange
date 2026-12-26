// Lets `npx tsc --noEmit` read the tests without a new package (@types/node).
declare module 'node:*';
declare const process: any;
