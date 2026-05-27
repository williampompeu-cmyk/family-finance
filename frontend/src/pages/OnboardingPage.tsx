import { useState } from "react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function OnboardingPage() {
  const { refreshProfile, signOut } = useAuth()
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  const [familyName, setFamilyName] = useState("")
  const [inviteCode, setInviteCode] = useState("")

  async function createFamily(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg("")
    setLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-family`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ name: familyName }),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error ?? "Erro ao criar família")
        toast.error(data.error ?? "Erro ao criar família")
        return
      }
      toast.success(`Família "${familyName}" criada!`)
      await refreshProfile()
      // Força reload para garantir que AppRoutes leia o perfil atualizado
      window.location.replace("/")
    } catch (err) {
      const msg = (err as Error).message
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  async function joinFamily(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg("")
    setLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/join-family`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ invite_code: inviteCode }),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error ?? "Código de convite inválido")
        toast.error(data.error ?? "Código de convite inválido")
        return
      }
      toast.success(`Você entrou na família "${data.family_name}"!`)
      await refreshProfile()
      window.location.replace("/")
    } catch (err) {
      const msg = (err as Error).message
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground text-xl font-bold">
            F
          </div>
          <h1 className="text-2xl font-bold">Bem-vindo ao FamilyFinance</h1>
          <p className="text-muted-foreground mt-1">Crie uma família ou entre com um convite</p>
        </div>

        {errorMsg && (
          <div className="bg-destructive/10 text-destructive text-sm rounded-md px-4 py-3">
            {errorMsg}
          </div>
        )}

        <Tabs defaultValue="create" onValueChange={() => setErrorMsg("")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="create">Criar família</TabsTrigger>
            <TabsTrigger value="join">Entrar com convite</TabsTrigger>
          </TabsList>

          <TabsContent value="create">
            <Card>
              <CardHeader>
                <CardTitle>Nova família</CardTitle>
                <CardDescription>Você será o administrador e poderá convidar membros.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={createFamily} className="space-y-4">
                  <div className="space-y-1">
                    <Label htmlFor="family-name">Nome da família</Label>
                    <Input id="family-name" placeholder="Ex: Família Silva" value={familyName}
                      onChange={e => setFamilyName(e.target.value)} required />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Criando..." : "Criar família"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="join">
            <Card>
              <CardHeader>
                <CardTitle>Entrar em família</CardTitle>
                <CardDescription>Use o código de convite que um admin compartilhou com você.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={joinFamily} className="space-y-4">
                  <div className="space-y-1">
                    <Label htmlFor="invite">Código de convite</Label>
                    <Input id="invite" placeholder="Ex: a3f2b1c4" value={inviteCode}
                      onChange={e => setInviteCode(e.target.value)} required />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Entrando..." : "Entrar na família"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <p className="text-center text-sm text-muted-foreground">
          <button onClick={signOut} className="hover:underline text-muted-foreground">
            Sair da conta
          </button>
        </p>
      </div>
    </div>
  )
}
