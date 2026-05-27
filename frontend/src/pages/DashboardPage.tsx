import { useEffect, useState } from "react"
import { format, startOfMonth, endOfMonth } from "date-fns"
import { ptBR } from "date-fns/locale"
import { TrendingUp, Receipt, Users, Tag } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { Expense, Category, Profile } from "@/types/database"

interface ExpenseWithRels extends Expense {
  categories: Pick<Category, "name"> | null
  profiles: Pick<Profile, "name"> | null
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

export default function DashboardPage() {
  const { profile } = useAuth()
  const [expenses, setExpenses] = useState<ExpenseWithRels[]>([])
  const [members, setMembers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)

  const now = new Date()
  const monthStart = startOfMonth(now).toISOString().split("T")[0]
  const monthEnd = endOfMonth(now).toISOString().split("T")[0]

  useEffect(() => {
    if (!profile?.family_id) return
    Promise.all([
      supabase.from("expenses")
        .select("*, categories(name), profiles(name)")
        .eq("family_id", profile.family_id)
        .gte("date", monthStart)
        .lte("date", monthEnd)
        .order("date", { ascending: false }),
      supabase.from("profiles")
        .select("*")
        .eq("family_id", profile.family_id),
    ]).then(([{ data: exp }, { data: mem }]) => {
      setExpenses((exp as unknown as ExpenseWithRels[]) ?? [])
      setMembers(mem ?? [])
      setLoading(false)
    })
  }, [profile?.family_id, monthStart, monthEnd])

  const totalMonth = expenses.reduce((s, e) => s + Number(e.amount), 0)
  const myTotal = expenses.filter(e => e.user_id === profile?.id).reduce((s, e) => s + Number(e.amount), 0)

  const byCategory = expenses.reduce<Record<string, number>>((acc, e) => {
    const cat = e.categories?.name ?? "Sem categoria"
    acc[cat] = (acc[cat] ?? 0) + Number(e.amount)
    return acc
  }, {})

  const topCategories = Object.entries(byCategory).sort(([, a], [, b]) => b - a).slice(0, 4)

  if (loading) return (
    <div className="flex items-center justify-center h-40">
      <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          {format(now, "MMMM 'de' yyyy", { locale: ptBR })}
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total do mês</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(totalMonth)}</p>
            <p className="text-xs text-muted-foreground mt-1">{expenses.length} lançamentos</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Meus gastos</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(myTotal)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {totalMonth > 0 ? `${((myTotal / totalMonth) * 100).toFixed(0)}% do total` : "—"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Membros</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{members.length}</p>
            <p className="text-xs text-muted-foreground mt-1">na família</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Categorias ativas</CardTitle>
            <Tag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{Object.keys(byCategory).length}</p>
            <p className="text-xs text-muted-foreground mt-1">com lançamentos</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top categories */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top categorias do mês</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topCategories.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum gasto registrado este mês.</p>
            )}
            {topCategories.map(([cat, total]) => (
              <div key={cat} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">{cat}</Badge>
                </div>
                <span className="text-sm font-medium">{formatCurrency(total)}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recent expenses */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lançamentos recentes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {expenses.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum gasto este mês.</p>
            )}
            {expenses.slice(0, 6).map(e => (
              <div key={e.id} className="flex items-center justify-between text-sm">
                <div className="min-w-0">
                  <p className="font-medium truncate">{e.description || e.categories?.name || "Sem descrição"}</p>
                  <p className="text-xs text-muted-foreground">
                    {e.profiles?.name} · {format(new Date(e.date + "T12:00:00"), "dd/MM")}
                  </p>
                </div>
                <span className="font-semibold ml-4 shrink-0">{formatCurrency(Number(e.amount))}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
