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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      checkout_consents: {
        Row: {
          accepted_at: string
          created_at: string
          email: string
          id: string
          ip_address: string | null
          product: string
          refund_policy_version: string
          stripe_session_id: string | null
          terms_version: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          created_at?: string
          email: string
          id?: string
          ip_address?: string | null
          product: string
          refund_policy_version: string
          stripe_session_id?: string | null
          terms_version: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          created_at?: string
          email?: string
          id?: string
          ip_address?: string | null
          product?: string
          refund_policy_version?: string
          stripe_session_id?: string | null
          terms_version?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          ip_hash: string | null
          message: string
          name: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          ip_hash?: string | null
          message: string
          name: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          ip_hash?: string | null
          message?: string
          name?: string
          subject?: string | null
        }
        Relationships: []
      }
      content_access_log: {
        Row: {
          accessed_at: string
          action: string
          content_id: string
          content_title: string
          content_type: string
          email: string | null
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          action: string
          content_id: string
          content_title: string
          content_type: string
          email?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accessed_at?: string
          action?: string
          content_id?: string
          content_title?: string
          content_type?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      content_items: {
        Row: {
          access: string
          created_at: string
          description: string | null
          duration: string | null
          id: string
          kind: string
          media_url: string | null
          min_tier: string
          parent_id: string | null
          published: boolean
          slug: string
          sort_order: number
          storage_path: string | null
          thumbnail: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access?: string
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          kind: string
          media_url?: string | null
          min_tier?: string
          parent_id?: string | null
          published?: boolean
          slug: string
          sort_order?: number
          storage_path?: string | null
          thumbnail?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          access?: string
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          kind?: string
          media_url?: string | null
          min_tier?: string
          parent_id?: string | null
          published?: boolean
          slug?: string
          sort_order?: number
          storage_path?: string | null
          thumbnail?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      ebook_files: {
        Row: {
          ebook_id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          ebook_id: string
          storage_path: string
        }
        Update: {
          ebook_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "ebook_files_ebook_id_fkey"
            columns: ["ebook_id"]
            isOneToOne: true
            referencedRelation: "ebooks"
            referencedColumns: ["id"]
          },
        ]
      }
      ebooks: {
        Row: {
          cover_path: string | null
          created_at: string
          description: string | null
          id: string
          min_tier: string
          price_cents: number | null
          published: boolean
          slug: string
          sort_order: number
          storage_path: string | null
          stripe_price_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          min_tier?: string
          price_cents?: number | null
          published?: boolean
          slug: string
          sort_order?: number
          storage_path?: string | null
          stripe_price_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          cover_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          min_tier?: string
          price_cents?: number | null
          published?: boolean
          slug?: string
          sort_order?: number
          storage_path?: string | null
          stripe_price_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      feature_pdfs: {
        Row: {
          access_level: string
          created_at: string
          created_by: string | null
          description: string | null
          feature_slug: string
          id: string
          sort_order: number
          storage_path: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_level?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          feature_slug: string
          id?: string
          sort_order?: number
          storage_path: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          access_level?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          feature_slug?: string
          id?: string
          sort_order?: number
          storage_path?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      lead_magnet_signups: {
        Row: {
          consent_text: string | null
          created_at: string
          email: string
          first_name: string
          id: string
          marketing_consent: boolean
          source: string
        }
        ComputedFields: never
        Insert: {
          consent_text?: string | null
          created_at?: string
          email: string
          first_name: string
          id?: string
          marketing_consent?: boolean
          source?: string
        }
        Update: {
          consent_text?: string | null
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          marketing_consent?: boolean
          source?: string
        }
        Relationships: []
      }
      media_assets: {
        Row: {
          bucket: string
          created_at: string
          created_by: string | null
          height: number | null
          id: string
          kind: string
          mime: string | null
          size: number | null
          storage_path: string
          tags: string[]
          title: string
          updated_at: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          bucket?: string
          created_at?: string
          created_by?: string | null
          height?: number | null
          id?: string
          kind?: string
          mime?: string | null
          size?: number | null
          storage_path: string
          tags?: string[]
          title: string
          updated_at?: string
          width?: number | null
        }
        Update: {
          bucket?: string
          created_at?: string
          created_by?: string | null
          height?: number | null
          id?: string
          kind?: string
          mime?: string | null
          size?: number | null
          storage_path?: string
          tags?: string[]
          title?: string
          updated_at?: string
          width?: number | null
        }
        Relationships: []
      }
      page_layouts: {
        Row: {
          blocks: NonNullable<Json>
          created_at: string
          id: string
          page_slug: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          created_at?: string
          id?: string
          page_slug: string
          status: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          blocks?: NonNullable<Json>
          created_at?: string
          id?: string
          page_slug?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      pages: {
        Row: {
          created_at: string
          id: string
          is_system: boolean
          meta_description: string | null
          nav_label: string | null
          show_in_nav: boolean
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_system?: boolean
          meta_description?: string | null
          nav_label?: string | null
          show_in_nav?: boolean
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_system?: boolean
          meta_description?: string | null
          nav_label?: string | null
          show_in_nav?: boolean
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      plan_access_changes: {
        Row: {
          admin_id: string
          changed_at: string
          id: string
          item_id: string
          item_label: string | null
          item_type: string
          new_level: string
          old_level: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          changed_at?: string
          id?: string
          item_id: string
          item_label?: string | null
          item_type: string
          new_level: string
          old_level: string
        }
        Update: {
          admin_id?: string
          changed_at?: string
          id?: string
          item_id?: string
          item_label?: string | null
          item_type?: string
          new_level?: string
          old_level?: string
        }
        Relationships: []
      }
      plan_access_sections: {
        Row: {
          default_level: string
          label: string
          section_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          default_level?: string
          label: string
          section_key: string
          updated_at?: string
        }
        Update: {
          default_level?: string
          label?: string
          section_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          phone: string | null
          restaurant_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          phone?: string | null
          restaurant_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          restaurant_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      site_theme: {
        Row: {
          created_at: string
          id: string
          status: string
          tokens: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status: string
          tokens?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          tokens?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      training_access_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          redeemed_at: string | null
          redeemed_org_ref: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          redeemed_at?: string | null
          redeemed_org_ref?: string | null
          status?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          redeemed_at?: string | null
          redeemed_org_ref?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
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
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waitlist_submissions: {
        Row: {
          consent_text: string
          created_at: string
          email: string
          id: string
          ip_hash: string
          marketing_consent: boolean
          name: string
          promo_code: string | null
          promo_code_sent_at: string | null
          stripe_promotion_code_id: string | null
        }
        ComputedFields: never
        Insert: {
          consent_text: string
          created_at?: string
          email: string
          id?: string
          ip_hash: string
          marketing_consent: boolean
          name: string
          promo_code?: string | null
          promo_code_sent_at?: string | null
          stripe_promotion_code_id?: string | null
        }
        Update: {
          consent_text?: string
          created_at?: string
          email?: string
          id?: string
          ip_hash?: string
          marketing_consent?: boolean
          name?: string
          promo_code?: string | null
          promo_code_sent_at?: string | null
          stripe_promotion_code_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_content_items: {
        Args: Record<PropertyKey, never>
        Returns: {
          access: string
          created_at: string
          description: string | null
          duration: string | null
          id: string
          kind: string
          media_url: string | null
          min_tier: string
          parent_id: string | null
          published: boolean
          slug: string
          sort_order: number
          storage_path: string | null
          thumbnail: string | null
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "content_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
