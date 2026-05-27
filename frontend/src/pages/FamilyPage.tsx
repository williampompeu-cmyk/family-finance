import { useEffect, useState } from "react"
import { Copy, Check } from "lucide-react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import type { Profile, Family } from "@/types/database"

export default function FamilyPage() {
  const { profile } = useAuth()
  const isAdmin = profile?.role === "admin"
  const [family, setFamily] = useState<Family | null>(null)
  const [members, setMembers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!profile?.family_id) return
    Promise.all([
      supabase.from("families").select("*").eq("id", profile.family_id).single(),
      supabase.from("profiles").select("*").eq("family_id", profile.family_id).order("name"),
    ]).then(([{ data: fam }, { data: mems }]) => {
      setFamily(fam)
      setMembers(mems ?? [])
      setLoading(false)
    })
  }, [profile?.family_id])

  async function copyInvite() {
    if (!family?.invite_code) return
    await navigator.clipboard.writeText(family.invite_code)
    setCopied(true)
    toast.success("Código copiado!")
    setTimeout(() => setCopied(false), 2000)
  }

  async function promoteAdmin(memberId: string) {
    if (!confirm("Promover este membro a administrador?")) return
    const { error } = await supabase.from("profiles").update({ role: "admin" }).eq("id", memberId)
    if (error) { toast.error(error.message); return }
    toast.success("Membro promovido a admin")
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role: "admin" } : m))
  }

  async function demoteAdmin(memberId: string) {
    if (!confirm("Rebaixar este admin a membro?")) return
    const { error } = await supabase.from("profiles").update({ role: "member" }).eq("id", memberId)
    if (error) { toast.error(error.message); return }
    toast.success("Admin rebaixado a membro")
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role: "member" } : m))
  }

  function initials(name: string) {
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
  }

  if (loading) return (
    <div className="flex items-center justify-center h-40">
      <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Família</h1>
        <p className="text-muted-foreground text-sm">Membros e configurações</p>
      </div>

      {/* Family info + invite */}
      <Card>
        <CardHeader>
          <CardTitle>{family?.name}</CardTitle>
          <CardDescription>Compartilhe o código abaixo para convidar membros</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wide font-medium">Código de convite</p>
            <div className="flex items-center gap-3">
              <code className="text-lg font-mono font-bold tracking-widest bg-muted px-4 py-2 rounded-lg">
                {family?.invite_code}
              </code>
              <Button variant="outline" size="sm" onClick={copyInvite}>
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copiado" : "Copiar"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle>Membros ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {members.map((m, i) => (
              <div key={m.id}>
                <div className="flex items-center justify-between px-6 py-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback>{initials(m.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">
                        {m.name}
                        {m.id === profile?.id && <span className="text-muted-foreground ml-1 text-xs">(você)</span>}
                      </p>
                      <Badge variant={m.role === "admin" ? "default" : "secondary"} className="text-xs mt-0.5">
                        {m.role === "admin" ? "Administrador" : "Membro"}
                      </Badge>
                    </div>
                  </div>

                  {isAdmin && m.id !== profile?.id && (
                    <div>
                      {m.role === "member" ? (
                        <Button variant="outline" size="sm" onClick={() => promoteAdmin(m.id)}>
                          Tornar admin
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => demoteAdmin(m.id)}>
                          Remover admin
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                {i < members.length - 1 && null}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Separator />
      <p className="text-xs text-muted-foreground">
        Membros entram na família usando o código de convite acima.
        Cada usuário só pode pertencer a uma família.
      </p>
    </div>
  )
}
