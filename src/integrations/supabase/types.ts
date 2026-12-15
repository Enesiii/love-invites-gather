export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_activity_log: {
        Row: {
          action: string
          actor: string
          after_values: Json | null
          before_values: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          after_values?: Json | null
          before_values?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          note?: string | null
        }
        Update: {
          action?: string
          actor?: string
          after_values?: Json | null
          before_values?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          note?: string | null
        }
        Relationships: []
      }
      admin_file_cleanup: {
        Row: {
          completed_at: string | null
          created_at: string
          error: string | null
          id: string
          invitation_id: string
          paths: string[]
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          invitation_id: string
          paths: string[]
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          invitation_id?: string
          paths?: string[]
        }
        Relationships: []
      }
      admin_template_settings: {
        Row: {
          active: boolean
          theme: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          theme: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      category_packages: {
        Row: {
          category: string
          features: string[]
          package: string
          price: number
          templates: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          features?: string[]
          package: string
          price: number
          templates?: string[]
          updated_at?: string
        }
        Update: {
          category?: string
          features?: string[]
          package?: string
          price?: number
          templates?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      event_photos: {
        Row: {
          created_at: string
          id: string
          invitation_id: string
          path: string
          show_in_gallery: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitation_id: string
          path: string
          show_in_gallery?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          invitation_id?: string
          path?: string
          show_in_gallery?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "event_photos_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_tutorial_sections: {
        Row: {
          content: NonNullable<Json>
          enabled: boolean
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      invitation_number_counter: {
        Row: {
          id: boolean
          next_value: number
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          next_value?: number
        }
        Update: {
          id?: boolean
          next_value?: number
        }
        Relationships: []
      }
      invitation_number_history: {
        Row: {
          assigned_at: string
          invitation_id: string
          number: number
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          invitation_id: string
          number: number
        }
        Update: {
          assigned_at?: string
          invitation_id?: string
          number?: number
        }
        Relationships: []
      }
      invitation_url_history: {
        Row: {
          created_at: string
          invitation_id: string
          path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invitation_id: string
          path: string
        }
        Update: {
          created_at?: string
          invitation_id?: string
          path?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitation_url_history_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          activated_at: string | null
          address: string | null
          admin_note: string | null
          archived_at: string | null
          canonical_path: string | null
          category: string
          closed_at: string | null
          cover_path: string | null
          cover_pos_x: number
          cover_pos_y: number
          cover_zoom: number
          created_at: string
          event_date: string
          event_time: string
          expected_guests: number | null
          id: string
          invitation_number: number | null
          is_test: boolean
          language: string | null
          manage_token: string
          maps_url: string | null
          message: string | null
          music: string | null
          owner_id: string | null
          parents: string | null
          partner_one: string
          partner_two: string
          public_number: string | null
          revision: number
          rsvp_one_time: boolean
          theme: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          address?: string | null
          admin_note?: string | null
          archived_at?: string | null
          canonical_path?: string | null
          category?: string
          closed_at?: string | null
          cover_path?: string | null
          cover_pos_x?: number
          cover_pos_y?: number
          cover_zoom?: number
          created_at?: string
          event_date: string
          event_time?: string
          expected_guests?: number | null
          id?: string
          invitation_number?: number | null
          is_test?: boolean
          language?: string | null
          manage_token?: string
          maps_url?: string | null
          message?: string | null
          music?: string | null
          owner_id?: string | null
          parents?: string | null
          partner_one: string
          partner_two: string
          public_number?: string | null
          revision?: number
          rsvp_one_time?: boolean
          theme?: string
          venue: string
        }
        Update: {
          activated_at?: string | null
          address?: string | null
          admin_note?: string | null
          archived_at?: string | null
          canonical_path?: string | null
          category?: string
          closed_at?: string | null
          cover_path?: string | null
          cover_pos_x?: number
          cover_pos_y?: number
          cover_zoom?: number
          created_at?: string
          event_date?: string
          event_time?: string
          expected_guests?: number | null
          id?: string
          invitation_number?: number | null
          is_test?: boolean
          language?: string | null
          manage_token?: string
          maps_url?: string | null
          message?: string | null
          music?: string | null
          owner_id?: string | null
          parents?: string | null
          partner_one?: string
          partner_two?: string
          public_number?: string | null
          revision?: number
          rsvp_one_time?: boolean
          theme?: string
          venue?: string
        }
        Relationships: []
      }
      order_requests: {
        Row: {
          category: string
          contact_email: string | null
          contact_phone: string
          created_at: string
          id: string
          notes: string | null
          partner_one: string
          partner_two: string
          status: string
          style: string
          wedding_date: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          contact_email?: string | null
          contact_phone: string
          created_at?: string
          id?: string
          notes?: string | null
          partner_one: string
          partner_two: string
          status?: string
          style: string
          wedding_date: string
        }
        Update: {
          category?: string
          contact_email?: string | null
          contact_phone?: string
          created_at?: string
          id?: string
          notes?: string | null
          partner_one?: string
          partner_two?: string
          status?: string
          style?: string
          wedding_date?: string
        }
        Relationships: []
      }
      owner_push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          invitation_id: string
          p256dh: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          invitation_id: string
          p256dh: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          invitation_id?: string
          p256dh?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_push_subscriptions_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_audit_log: {
        Row: {
          actor: string
          created_at: string
          id: number
          new_status: string
          note: string | null
          old_status: string | null
          order_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          id?: never
          new_status: string
          note?: string | null
          old_status?: string | null
          order_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          id?: never
          new_status?: string
          note?: string | null
          old_status?: string | null
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_audit_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_orders: {
        Row: {
          access_token: string
          amount: number
          category: string
          confirmation_email_sent_at: string | null
          confirmation_email_status: string | null
          confirmed_by: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          expires_at: string | null
          id: string
          invitation_id: string
          order_number: string
          package: string
          paid_at: string | null
          payment_email_sent_at: string | null
          payment_email_status: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          amount: number
          category?: string
          confirmation_email_sent_at?: string | null
          confirmation_email_status?: string | null
          confirmed_by?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          expires_at?: string | null
          id?: string
          invitation_id: string
          order_number: string
          package: string
          paid_at?: string | null
          payment_email_sent_at?: string | null
          payment_email_status?: string | null
          status?: string
        }
        Update: {
          access_token?: string
          amount?: number
          category?: string
          confirmation_email_sent_at?: string | null
          confirmation_email_status?: string | null
          confirmed_by?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          expires_at?: string | null
          id?: string
          invitation_id?: string
          order_number?: string
          package?: string
          paid_at?: string | null
          payment_email_sent_at?: string | null
          payment_email_status?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_orders_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_settings: {
        Row: {
          bank_name: string
          beneficiary: string
          iban: string
          id: boolean
          instructions: string
          order_expiration_days: number
          support_email: string
          updated_at: string
          whatsapp_number: string
        }
        ComputedFields: never
        Insert: {
          bank_name?: string
          beneficiary?: string
          iban?: string
          id?: boolean
          instructions?: string
          order_expiration_days?: number
          support_email?: string
          updated_at?: string
          whatsapp_number?: string
        }
        Update: {
          bank_name?: string
          beneficiary?: string
          iban?: string
          id?: boolean
          instructions?: string
          order_expiration_days?: number
          support_email?: string
          updated_at?: string
          whatsapp_number?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          invitation_id: string
          p256dh: string
          rsvp_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          invitation_id: string
          p256dh: string
          rsvp_id: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          invitation_id?: string
          p256dh?: string
          rsvp_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_rsvp_id_fkey"
            columns: ["rsvp_id"]
            isOneToOne: false
            referencedRelation: "rsvps"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_notifications: {
        Row: {
          created_at: string
          error: string | null
          id: string
          invitation_id: string
          kind: string
          status: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          invitation_id: string
          kind: string
          status: string
          subscription_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          invitation_id?: string
          kind?: string
          status?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_notifications_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminder_notifications_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "push_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_settings: {
        Row: {
          id: boolean
          push_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          push_enabled?: boolean
        }
        Update: {
          id?: boolean
          push_enabled?: boolean
        }
        Relationships: []
      }
      rsvps: {
        Row: {
          approval: string
          attending: boolean
          browser_token_hash: string | null
          calendar_added: string | null
          created_at: string
          guest_count: number
          guest_name: string
          id: string
          invitation_id: string
          note: string | null
          push_status: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          approval?: string
          attending: boolean
          browser_token_hash?: string | null
          calendar_added?: string | null
          created_at?: string
          guest_count?: number
          guest_name: string
          id?: string
          invitation_id: string
          note?: string | null
          push_status?: string | null
          source?: string
        }
        Update: {
          approval?: string
          attending?: boolean
          browser_token_hash?: string | null
          calendar_added?: string | null
          created_at?: string
          guest_count?: number
          guest_name?: string
          id?: string
          invitation_id?: string
          note?: string | null
          push_status?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "rsvps_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_archive_invitations: {
        Args: { p_ids: string[]; p_note?: string; p_restore: boolean }
        Returns: number
      }
      admin_delete_test_invitations: {
        Args: { p_confirm: string; p_ids: string[]; p_note?: string }
        Returns: number
      }
      admin_manage_guest: {
        Args: { p_fields?: Json; p_guest?: string; p_invitation: string }
        Returns: string
      }
      admin_manage_template: {
        Args: { p_active: boolean; p_theme: string }
        Returns: boolean
      }
      admin_numbering_info: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_payment_transition: {
        Args: { p_action: string; p_expires?: string; p_id: string }
        Returns: Json
      }
      admin_remove_media: {
        Args: { p_invitation: string; p_media: string }
        Returns: boolean
      }
      admin_save_invitation: {
        Args: {
          p_cover?: Json
          p_fields: Json
          p_id: string
          p_note?: string
          p_order?: Json
          p_revision: number
        }
        Returns: boolean
      }
      admin_set_next_invitation_number: {
        Args: { p_confirm: string; p_next: number; p_note?: string }
        Returns: boolean
      }
      admin_set_next_order_number: {
        Args: { p_confirm: string; p_next: number; p_note?: string }
        Returns: boolean
      }
      admin_update_invitation: {
        Args: {
          p_fields: Json
          p_id: string
          p_note?: string
          p_order?: Json
          p_revision: number
        }
        Returns: boolean
      }
      admin_workspace: {
        Args: {
          p_archived?: boolean
          p_category?: string
          p_offset?: number
          p_package?: string
          p_q?: string
          p_status?: string
          p_test?: string
        }
        Returns: Json
      }
      claim_initial_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      delete_admin_payment_order: { Args: { p_id: string }; Returns: boolean }
      delete_admin_reminder_subscription: {
        Args: { p_notification_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invitation_canonical_path: {
        Args: {
          p_category: string
          p_date: string
          p_number: string
          p_one: string
          p_two: string
        }
        Returns: string
      }
      invitation_slug: { Args: { p_text: string }; Returns: string }
      next_order_number: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      app_role: "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin"],
    },
  },
} as const
