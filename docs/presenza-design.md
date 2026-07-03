# Presenza — Confirmação de convidados para eventos

## O que é

App para anfitriões de casamentos, 15 anos e festas gerenciarem lista de convidados com confirmação de presença via WhatsApp, cadastro de dados e verificação facial.

## Fluxo principal

1. **Anfitrião cria o evento** (casamento, 15 anos, festa etc.) e monta a lista de convidados.
2. **Convite é enviado via WhatsApp**, em um dos três modos:
   - **Link individual manual** — app gera um link único por convidado (com nome/token); anfitrião copia e encaminha ele mesmo.
   - **Disparo automático via API** *(recurso pago)* — app dispara a mensagem para todos os números da lista via WhatsApp Business API, sem o anfitrião precisar enviar nada.
   - **Link único de grupo** — um único link é solto num grupo do WhatsApp ou status; cada pessoa se identifica ao se cadastrar.
3. **Convidado se cadastra**: preenche dados (nome, telefone, acompanhantes) e faz uma captura facial.
4. **Anfitrião aprova manualmente**, um a um, revisando foto + dados de cada cadastro pendente.
5. **Convidado aprovado** fica com status "confirmado". A foto facial fica associada ao registro para reconhecimento na entrada do evento (check-in).

## Papéis

- **Anfitrião**: cria evento, gerencia lista, aprova/rejeita cadastros.
- **Convidado**: recebe convite, cadastra dados + facial, acompanha status da própria confirmação.

## Modelo de negócio

Dois modelos em desenho — decisão final fica para depois, com base em quem é o público inicial (pessoa física fazendo um evento único vs. profissional de evento recorrente):

### Opção A — Cobrança por evento (pacote único)
- Preço fixo por evento, provavelmente por faixa de nº de convidados.
- Bom para quem vai fazer um casamento/15 anos e não vai usar o app de novo tão cedo.
- Disparo via API é add-on pago separado, mesmo dentro do pacote.

### Opção B — Assinatura mensal
- Mensalidade dá direito a criar eventos ilimitados (ou até um limite generoso) com todos os recursos.
- Faz mais sentido para cerimonialistas, buffets e produtoras de evento que rodam múltiplos eventos por mês.
- Disparo via API pode vir incluso no plano ou como add-on, a definir.

Em ambos os modelos, o disparo automático via WhatsApp API é a alavanca de monetização mais clara, pois tem custo direto (tarifação por mensagem da própria API).

## Stack tecnológica

- **Frontend**: React como PWA (service worker + manifest, instalável no celular), consumindo a API do Django REST. Escolhido pensando na futura migração para app nativo (React Native), reaproveitando conceitos e a mesma API.
- **Backend**: Django + Django REST Framework, API-first — a mesma API atende o PWA hoje e o app nativo no futuro.
- **Banco de dados**: PostgreSQL.
- **Reconhecimento facial**: biblioteca open-source rodando no próprio Django (`face_recognition`, baseada em dlib) — roda bem em CPU, sem depender de GPU nem de custo por chamada a terceiros, e mantém o dado biométrico dentro da própria infra (relevante para LGPD). Alternativa mais pesada para o futuro, se precisar de mais precisão: DeepFace.
- **WhatsApp**: Meta Cloud API oficial, usada apenas no modo de disparo automático (recurso pago). Os modos de link individual e link de grupo não dependem de nenhuma integração de WhatsApp — são só geração de link.
- **Hospedagem**: VPS na Hostinger.
- **Armazenamento de fotos**: disco local do VPS para o MVP; migrar para storage tipo S3-compatible só se o volume de fotos justificar.

## Fora de escopo (por enquanto)

- Check-in automatizado no dia do evento (câmera na portaria reconhecendo rostos em tempo real). Fica como visão futura — a foto facial cadastrada serve de base para isso, mas o reconhecimento ao vivo não é requisito do MVP.
- Modelo de negócio definitivo — as duas opções acima seguem em aberto até validação com early adopters.
