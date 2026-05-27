import { useEffect, useState } from "react"
import { format } from "date-fns"
import { Plus, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import type { Expense, Category, Profile } from "@/types/database"

interface ExpenseRow extends Expense {
  categories: Pick<Category, "name"> | null
  profiles: Pick<Profile, "name"> | null
}

function formatCurrency(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v)
}

const EMPTY_FORM = { amount: "", date: new Date().toISOString().split("T")[0], description: "", category_id: "" }

export default function ExpensesPage() {
  const { profile } = useAuth()
  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ExpenseRow | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [filterMember, setFilterMember] = useState("all")
  const [filterCat, setFilterCat] = useState("all")
  const [members, setMembers] = useState<Profile[]>([])

  async function load() {
    if (!profile?.family_id) return
    const [{ data: exp }, { data: cats }, { data: mems }] = await Promise.all([
      supabase.from("expenses").select("*, categories(name), profiles(name)")
        .eq("family_id", profile.family_id).order("date", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from("categories").select("*").eq("family_id", profile.family_id).eq("archived", false).order("name"),
      supabase.from("profiles").select("*").eq("family_id", profile.family_id),
    ])
    setExpenses((exp as unknown as ExpenseRow[]) ?? [])
    setCategories(cats ?? [])
    setMembers(mems ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [profile?.family_id])

  function openNew() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  function openEdit(e: ExpenseRow) {
    setEditing(e)
    setForm({ amount: String(e.amount), date: e.date, description: e.description ?? "", category_id: e.category_id ?? "" })
    setOpen(true)
  }

  async function save() {
    if (!profile) return
    const amount = parseFloat(form.amount)
    if (isNaN(amount) || amount <= 0) { toast.error("Valor inválido"); return }
    if (!form.date) { toast.error("Data obrigatória"); return }
    setSaving(true)
    try {
      if (editing) {
        const { error } = await supabase.from("expenses").update({
          amount, date: form.date, description: form.description || null,
          category_id: form.category_id || null,
        }).eq("id", editing.id)
        if (error) throw error
        toast.success("Gasto atualizado")
      } else {
        const { error } = await supabase.from("expenses").insert({
          user_id: profile.id, family_id: profile.family_id!,
          amount, date: form.date, description: form.description || null,
          category_id: form.category_id || null,
        })
        if (error) throw error
        toast.success("Gasto registrado")
      }
      setOpen(false)
      await load()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: string) {
    if (!confirm("Excluir este gasto?")) return
    const { error } = await supabase.from("expenses").delete().eq("id", id)
    if (error) { toast.error(error.message); return }
    toast.success("Gasto excluído")
    setExpenses(prev => prev.filter(e => e.id !== id))
  }

  const filtered = expenses
    .filter(e => filterMember === "all" || e.user_id === filterMember)
    .filter(e => filterCat === "all" || e.category_id === filterCat)

  const total = filtered.reduce((s, e) => s + Number(e.amount), 0)

  if (loading) return (
    <div className="flex items-center justify-center h-40">
      <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Gastos</h1>
          <p className="text-muted-foreground text-sm">Todos os lançamentos da família</p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Novo gasto</Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={filterMember} onValueChange={setFilterMember}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Membro" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os membros</SelectItem>
            {members.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="ml-auto text-sm text-muted-foreground self-center">
          Total: <span className="font-semibold text-foreground">{formatCurrency(total)}</span>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Descrição</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Membro</TableHead>
              <TableHead>Data</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  Nenhum gasto encontrado.
                </TableCell>
              </TableRow>
            )}
            {filtered.map(e => (
              <TableRow key={e.id}>
                <TableCell className="font-medium">{e.description || "—"}</TableCell>
                <TableCell>
                  {e.categories ? <Badge variant="secondary">{e.categories.name}</Badge> : <span className="text-muted-foreground text-xs">—</span>}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{e.profiles?.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {format(new Date(e.date + "T12:00:00"), "dd/MM/yyyy")}
                </TableCell>
                <TableCell className="text-right font-semibold">{formatCurrency(Number(e.amount))}</TableCell>
                <TableCell>
                  {e.user_id === profile?.id && (
                    <div className="flex items-center gap-1 justify-end">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(e)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => remove(e.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Form dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar gasto" : "Novo gasto"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Valor (R$)</Label>
                <Input type="number" min="0.01" step="0.01" placeholder="0,00"
                  value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Data</Label>
                <Input type="date" value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Descrição</Label>
              <Input placeholder="Ex: Supermercado" value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Categoria</Label>
              <Select value={form.category_id || "none"} onValueChange={v => setForm(f => ({ ...f, category_id: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar categoria" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem categoria</SelectItem>
                  {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
