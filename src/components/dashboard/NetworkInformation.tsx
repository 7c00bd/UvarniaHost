import { ExternalLink, Info } from "lucide-react";

const tunnelsUrl = "https://playit.gg/account/tunnels";

interface NetworkInformationProps {
  fr: boolean;
  windows: boolean;
  port: number;
  onChoose: (mode: "managed" | "installed") => void;
  onOpenUrl: (url: string) => void;
}

export function NetworkInformation({ fr, windows, port, onChoose, onOpenUrl }: NetworkInformationProps) {
  const target = "127.0.0.1:" + port;

  return (
    <div className="network-guide">
      <section className="obs-panel">
        <h2><Info size={20} />{fr ? "Sans l’application Playit" : "Without the Playit app"}</h2>
        <p className="network-guide-recommended">{fr ? "Le plus simple si tu pars de zéro" : "Recommended for first-time setup"}</p>
        <ol>
          <li>{fr ? "Choisis Agent intégré, puis clique sur Démarrer ou associer l’agent. Au premier lancement, UvarniaHost prépare le programme Playit en arrière-plan." : "Choose the built-in agent and select Start or link agent. On the first run, UvarniaHost prepares the Playit program in the background."}</li>
          <li>{fr ? "Ouvre le lien d’association ou copie-le dans ton navigateur. Connecte-toi à Playit et approuve la demande d’association. Reviens ensuite dans UvarniaHost." : "Open the linking URL or copy it to your browser. Sign in to Playit and approve the link, then return to UvarniaHost."}</li>
          <li>{fr ? "Clique sur Créer le tunnel Minecraft automatiquement si aucune adresse publique n’apparaît. Si Playit demande une configuration manuelle, crée un tunnel Minecraft Java, sélectionne l’agent que tu viens d’associer et indique la destination" : "Select Create Minecraft tunnel automatically if no public address appears. If Playit requires manual setup, create a Minecraft Java tunnel, select the agent you just linked and enter the destination"} <code>{target}</code>.</li>
          <li>{fr ? "Démarre Minecraft Server dans UvarniaHost, garde l’agent lancé et copie l’adresse publique affichée dans Réseau. Tes amis collent cette adresse dans Minecraft Java → Multijoueur → Connexion directe." : "Start the Minecraft server in UvarniaHost, leave the agent running and copy the public address from Network. Your friends can paste it into Minecraft Java under Multiplayer → Direct Connection."}</li>
        </ol>
        <button type="button" className="obs-button obs-primary" onClick={() => onChoose("managed")}>{fr ? "Utiliser l’agent intégré" : "Use the built-in agent"}</button>
      </section>

      <section className="obs-panel">
        <h2>{fr ? "Avec l’application Playit sur Windows" : "With the Playit app on Windows"}</h2>
        <p>{fr ? "Choisis cette option si ton agent est déjà associé dans Playit." : "Choose this option if your agent is already linked in Playit."}</p>
        <ol>
          <li>{fr ? "Installe Playit si nécessaire. Ouvre l’application officielle, connecte-toi et termine l’association de l’agent." : "Install Playit if needed. Open the official app, sign in and complete agent setup."}</li>
          <li>{fr ? "Dans UvarniaHost, sélectionne Service Playit installé sur Windows. S’il est arrêté, clique sur Démarrer le service Playit ou démarre-le depuis l’application officielle." : "In UvarniaHost, select Installed Playit Windows service. If it is stopped, select Start Playit service or start it in the official app."}</li>
          <li>{fr ? "Dans ton compte Playit, crée ou réactive un tunnel Minecraft Java pour cet agent. Sa destination doit être" : "In your Playit account, create or enable a Minecraft Java tunnel for that agent. Its destination must be"} <code>{target}</code>.</li>
          <li>{fr ? "Démarre ton serveur Minecraft et copie l’adresse publique qui apparaît dans Réseau. Tu peux couper le service avec Arrêter le service Playit. Cela coupe aussi les autres tunnels qui utilisent ce service." : "Start your Minecraft server and copy the public address from Network. Stop Playit service turns off the service and its other tunnels as well."}</li>
        </ol>
        <div className="network-guide-actions">
          {windows && <button type="button" className="obs-button" onClick={() => onChoose("installed")}>{fr ? "Utiliser le service Windows" : "Use the Windows service"}</button>}
          <button type="button" className="obs-button" onClick={() => onOpenUrl("https://playit.gg/download")}><ExternalLink size={16} />{fr ? "Télécharger Playit" : "Download Playit"}</button>
        </div>
      </section>

      <section className="obs-panel">
        <h2>{fr ? "Si un joueur n’arrive pas à rejoindre" : "If players cannot connect"}</h2>
        <ul>
          <li>{fr ? "Le lien d’association a expiré. Utilise Réassocier l’agent pour obtenir un nouveau lien. Avec le service Windows, refais l’association dans Playit." : "The link expired. Use Relink agent to get a new URL. For the Windows service, relink in Playit."}</li>
          <li>{fr ? "L’adresse publique manque. Vérifie que le tunnel est activé, qu’il appartient à l’agent sélectionné et qu’il pointe sur la destination" : "The public address is missing. Check that the tunnel is enabled, assigned to the selected agent and points to"} <code>{target}</code>.</li>
          <li>{fr ? "L’adresse s’affiche mais la connexion échoue. Vérifie que le serveur répond d’abord avec l’adresse locale, puis fais tester l’adresse publique depuis un autre réseau." : "The address appears but joining fails. Check the server using its local address first, then test the public address from another network."}</li>
        </ul>
        <button type="button" className="obs-button" onClick={() => onOpenUrl(tunnelsUrl)}><ExternalLink size={16} />{fr ? "Ouvrir les tunnels Playit" : "Open Playit tunnels"}</button>
      </section>
    </div>
  );
}
