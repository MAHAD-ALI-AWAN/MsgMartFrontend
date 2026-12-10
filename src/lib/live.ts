// Live shopping: what the server says about live videos.
export interface LiveList {
  /** False until the video service has its keys on the server. */
  ready: boolean;
  streams: LiveStreamInfo[];
}

export interface LiveStreamInfo {
  id: number;
  title: string;
  host: string;
  viewers: number;
  mine: boolean;
}

export interface LiveJoin {
  url: string;
  token: string;
  host: boolean;
  title: string;
  hostName: string;
  shopId: number;
}

export interface LiveComment {
  id: number;
  author: string;
  text: string;
}

export interface LiveProduct {
  id: number;
  name: string;
  price: number;
}

export interface LiveState {
  ended: boolean;
  viewers: number;
  hearts: number;
  comments: LiveComment[];
  product: (LiveProduct & { stock: number; shopId: number }) | null;
}
