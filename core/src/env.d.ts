// The few platform globals the core uses; Node and every browser have them. (No DOM in the core.)
declare class URL {
  constructor(url: string, base?: string);
  readonly hostname: string;
  readonly pathname: string;
  readonly protocol: string;
  readonly href: string;
}
declare function atob(s: string): string;
declare function btoa(s: string): string;
