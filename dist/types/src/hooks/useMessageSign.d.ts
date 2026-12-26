type MessageOptions = {
    address: string;
    message: string;
    wallet: string;
    fractal?: boolean;
};
export declare function useMessageSign(): {
    signMessage: (options: MessageOptions) => Promise<void>;
    loading: boolean;
    result: string | null;
    error: Error | null;
};
export {};
