import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

// Local Database Types
export interface Model {
    id: string;
    name: string;
    model_type: string;
    status: 'draft' | 'training' | 'trained' | 'deployed' | 'failed';
    description?: string;
    accuracy: number | null;
    parameters: any;
    created_at: string;
    updated_at: string;
    user_id: string;
    training_progress: number | null;
}

export interface TrainingJob {
    id: string;
    model_id: string;
    user_id: string;
    status: 'queued' | 'running' | 'completed' | 'failed' | 'paused';
    epochs: number;
    current_epoch: number;
    progress: number;
    loss?: number;
    accuracy?: number;
    started_at: string;
    completed_at?: string;
    created_at: string;
}

export interface Deployment {
    id: string;
    model_id: string;
    user_id: string;
    name: string;
    status: 'active' | 'inactive' | 'failed';
    endpoint_url: string;
    requests_count: number;
    avg_latency: number;
    created_at: string;
}

export interface ApiKey {
    id: string;
    user_id: string;
    name: string;
    key_prefix: string;
    created_at: string;
    revoked_at?: string;
}

export interface UserProfile {
    id: string; // user_id
    full_name?: string;
    organization?: string;
    avatar_url?: string;
    email?: string;
    created_at: string;
}

export interface ModelVersion {
    id: string;
    model_id: string;
    user_id: string;
    version_number: number;
    name: string | null;
    description: string | null;
    parameters: any;
    accuracy: number | null;
    training_progress: number | null;
    status: 'draft' | 'training' | 'trained' | 'deployed' | 'failed';
    created_at: string;
    snapshot_data: any;
}

// Helper to manage local storage
const DB_PREFIX = 'molmo_local_db_';

class LocalDB {
    private getItem<T>(table: string): T[] {
        const data = localStorage.getItem(`${DB_PREFIX}${table}`);
        return data ? JSON.parse(data) : [];
    }

    private setItem<T>(table: string, data: T[]) {
        localStorage.setItem(`${DB_PREFIX}${table}`, JSON.stringify(data));
    }

    // Generic methods
    getAll<T>(table: string): T[] {
        return this.getItem<T>(table);
    }

    getById<T extends { id: string }>(table: string, id: string): T | undefined {
        return this.getItem<T>(table).find(item => item.id === id);
    }

    insert<T extends { id?: string }>(table: string, item: T): T {
        const items = this.getItem<T>(table);
        const newItem = {
            ...item,
            id: item.id || Math.random().toString(36).substr(2, 9),
            created_at: new Date().toISOString()
        } as T; // Cast needed as we are adding id/created_at

        items.push(newItem);
        this.setItem(table, items);
        return newItem;
    }

    update<T extends { id: string }>(table: string, id: string, updates: Partial<T>): T | null {
        const items = this.getItem<T>(table);
        const index = items.findIndex(item => item.id === id);
        if (index === -1) return null;

        items[index] = { ...items[index], ...updates, updated_at: new Date().toISOString() };
        this.setItem(table, items);
        return items[index];
    }

    delete(table: string, id: string): void {
        const items = this.getItem<any>(table);
        const filtered = items.filter(item => item.id !== id);
        this.setItem(table, filtered);
    }

    // Specific queries matching Supabase style for easier migration
    from(table: string) {
        return {
            select: (columns: string = '*') => {
                let data = this.getAll<any>(table);
                let error = null;

                // Chainable methods
                const methods = {
                    eq: (column: string, value: any) => {
                        data = data.filter(item => item[column] === value);
                        return methods;
                    },
                    neq: (column: string, value: any) => {
                        data = data.filter(item => item[column] !== value);
                        return methods;
                    },
                    order: (column: string, { ascending = true }: { ascending?: boolean } = {}) => {
                        data.sort((a, b) => {
                            if (a[column] < b[column]) return ascending ? -1 : 1;
                            if (a[column] > b[column]) return ascending ? 1 : -1;
                            return 0;
                        });
                        return methods;
                    },
                    is: (column: string, value: any) => { // Handling 'is null' mostly
                        data = data.filter(item => value === null ? item[column] == null : item[column] === value);
                        return methods;
                    },
                    single: () => {
                        return {
                            data: data[0] || null,
                            error,
                            then: (onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) => {
                                return Promise.resolve({ data: data[0] || null, error }).then(onfulfilled, onrejected);
                            }
                        };
                    },
                    maybeSingle: () => {
                        return {
                            data: data[0] || null,
                            error,
                            then: (onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) => {
                                return Promise.resolve({ data: data[0] || null, error }).then(onfulfilled, onrejected);
                            }
                        };
                    },
                    then: (onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) => {
                        return Promise.resolve({ data, error }).then(onfulfilled, onrejected);
                    }
                };

                // Return promise-like object for await
                return methods;
            },
            insert: (item: any) => {
                const newItem = this.insert(table, item);
                return {
                    select: () => ({
                        single: () => ({
                            data: newItem,
                            error: null,
                            then: (onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) => {
                                return Promise.resolve({ data: newItem, error: null }).then(onfulfilled, onrejected);
                            }
                        })
                    }),
                    then: (onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) => {
                        return Promise.resolve({ data: [newItem], error: null }).then(onfulfilled, onrejected);
                    }
                }
            },
            update: (updates: any) => {
                return {
                    eq: (column: string, value: any) => {
                        if (column === 'id') {
                            this.update(table, value, updates);
                        } else {
                            // Mass update not fully supported in this simple mock, but iterating:
                            const items = this.getAll<any>(table);
                            items.forEach(item => {
                                if (item[column] === value) {
                                    this.update(table, item.id, updates);
                                }
                            });
                        }
                        return {
                            then: (onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) => {
                                return Promise.resolve({ error: null }).then(onfulfilled, onrejected);
                            }
                        };
                    }
                }
            },
            delete: () => {
                return {
                    eq: (column: string, value: any) => {
                        // Mass delete support
                        const items = this.getAll<any>(table);
                        items.filter(item => item[column] === value).forEach(item => {
                            this.delete(table, item.id);
                        });
                        return {
                            then: (onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) => {
                                return Promise.resolve({ error: null }).then(onfulfilled, onrejected);
                            }
                        };
                    }
                }
            }
        };
    }
}

export const localDB = new LocalDB();
