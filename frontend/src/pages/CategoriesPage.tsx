import { useEffect, useState } from "react"
import { Plus, Archive, ArchiveRestore } from "lucide-react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import type { Category } from "@/types/database"

export default function CategoriesPage() {
  const { profile } = useAuth()
  const isAdmin = profile?.role === "admin"
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [showArchived, setShowArchived] = useState(false)

  async function load() {
    if (!profile?.family_id) return
    const { data } = await supabase.from("categories").select("*")
      .eq("family_id", profile.family_id).order("name")
    setCategories(data ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [profile?.family_id])

  async function create() {
    if (!name.trim() || !profile?.family_id) return
    setSaving(true)
    const { error } = await supabase.from("categories").insert({
      family_id: profile.family_id, name: name.trim(),
    })
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success("Categoria criada")
    setName("")
    setOpen(false)
    await load()
  }

  async function toggleArchive(cat: Category) {
    const { error } = await supabase.from("categories")
      .update({ archived: !cat.archived }).eq("id", cat.id)
    if (error) { toast.error(error.message); return }
    toast.success(cat.archived ? "Categoria restaurada" : "Categoria arquivada")
    await load()
  }

  const active = categories.filter(c => !c.archived)
  const archived = categories.filter(c => c.archived)

  if (loading) return (
    <div className="flex items-center justify-center h-40">
      <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Categorias</h1>
          <p className="text-muted-foreground text-sm">
            {isAdmin ? "Gerencie as categorias da família" : "Categorias disponíveis"}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => { setName(""); setOpen(true) }}>
            <Plus className="h-4 w-4 mr-1" /> Nova categoria
          </Button>
        )}
      </div>

      {/* Active */}
      <div className="rounded-lg border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b bg-muted/30">
          <h2 className="text-sm font-semibold">Ativas ({active.length})</h2>
        </div>
        <div className="divide-y">
          {active.length === 0 && (
            <p className="px-4 py-6 text-sm text-center text-muted-foreground">Nenhuma categoria ativa.</p>
          )}
          {active.map(cat => (
            <div key={cat.id} className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{cat.name}</span>
                {cat.is_default && <Badge variant="secondary" className="text-xs">padrão</Badge>}
              </div>
              {isAdmin && (
                <Button variant="ghost" size="sm" onClick={() => toggleArchive(cat)}>
                  <Archive className="h-3.5 w-3.5 mr-1" /> Arquivar
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Archived toggle */}
      {archived.length > 0 && (
        <div>
          <button
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            onClick={() => setShowArchived(v => !v)}
          >
            {showArchived ? "Ocultar" : "Mostrar"} arquivadas ({archived.length})
          </button>
          {showArchived && (
            <div className="rounded-lg border bg-card overflow-hidden mt-3">
              <div className="px-4 py-3 border-b bg-muted/30">
                <h2 className="text-sm font-semibold text-muted-foreground">Arquivadas</h2>
              </div>
              <div className="divide-y">
                {archived.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between px-4 py-3 opacity-60">
                    <span className="text-sm font-medium line-through">{cat.name}</span>
                    {isAdmin && (
                      <Button variant="ghost" size="sm" onClick={() => toggleArchive(cat)}>
                        <ArchiveRestore className="h-3.5 w-3.5 mr-1" /> Restaurar
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!isAdmin && (
        <>
          <Separator />
          <p className="text-sm text-muted-foreground">
            Apenas administradores podem criar ou arquivar categorias.
          </p>
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nova categoria</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Nome</Label>
              <Input placeholder="Ex: Viagens" value={name}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && create()} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={create} disabled={saving || !name.trim()}>
              {saving ? "Criando..." : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
