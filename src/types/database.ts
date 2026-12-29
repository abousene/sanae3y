// أنواع مكتوبة يدويًا تطابق supabase/migrations. حدّثها مع كل migration.
export type UserRole = 'client' | 'pro'

type Table<Row, Update = never> = { Row: Row; Insert: never; Update: Update; Relationships: [] }

export type Profile = {
  id: string
  role: UserRole
  full_name: string
  status: 'active' | 'suspended'
  governorate_id: number | null
}
export type Governorate = { id: number; name_ar: string }
export type Trade = { id: number; slug: string; name_ar: string; description_ar: string; icon: string }

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, { full_name?: string; governorate_id?: number | null }>
      profile_private: Table<{ user_id: string; phone: string | null }, { phone?: string | null }>
      governorates: Table<Governorate>
      trades: Table<Trade>
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
