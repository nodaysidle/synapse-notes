export type NoteStatus = 'pending' | 'processing' | 'completed' | 'failed'
export type ProcessingStage = 'transcribing' | 'distilling' | 'painting'

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string
          name: string
          invite_code: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          invite_code?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          invite_code?: string | null
          created_at?: string
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          id: string
          workspace_id: string
          user_id: string
          display_name: string
          created_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          user_id: string
          display_name: string
          created_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          user_id?: string
          display_name?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      notes: {
        Row: {
          id: string
          workspace_id: string
          created_by: string | null
          title: string
          content: string | null
          transcript: string | null
          audio_url: string | null
          image_url: string | null
          duration: number | null
          embedding: string | null
          embedding_status: NoteStatus
          summary: string | null
          tags: string[]
          action_items: string[]
          language: string | null
          image_subject: string | null
          processing_stage: ProcessingStage | null
          processing_error: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          created_by: string
          title: string
          content?: string | null
          transcript?: string | null
          audio_url?: string | null
          image_url?: string | null
          duration?: number | null
          embedding?: number[] | null
          embedding_status?: NoteStatus
          summary?: string | null
          tags?: string[]
          action_items?: string[]
          language?: string | null
          image_subject?: string | null
          processing_stage?: ProcessingStage | null
          processing_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          created_by?: string
          title?: string
          content?: string | null
          transcript?: string | null
          audio_url?: string | null
          image_url?: string | null
          duration?: number | null
          embedding?: number[] | null
          embedding_status?: NoteStatus
          summary?: string | null
          tags?: string[]
          action_items?: string[]
          language?: string | null
          image_subject?: string | null
          processing_stage?: ProcessingStage | null
          processing_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      tags: {
        Row: {
          id: string
          name: string
          workspace_id: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          workspace_id: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          workspace_id?: string
          created_at?: string
        }
        Relationships: []
      }
      note_tags: {
        Row: {
          note_id: string
          tag_id: string
        }
        Insert: {
          note_id: string
          tag_id: string
        }
        Update: {
          note_id?: string
          tag_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_my_workspace_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      create_workspace_with_member: {
        Args: {
          workspace_name: string
          invite_code_param: string
          display_name_param: string
        }
        Returns: {
          id: string
          name: string
          invite_code: string
          created_at: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// Convenience types
export type Notebook = Database['public']['Tables']['workspaces']['Row']
export type NoteRow = Database['public']['Tables']['notes']['Row']
/** A note as the app holds it: every column except the embedding vector. */
export type Note = Omit<NoteRow, 'embedding'>
