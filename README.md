# Temporizador partilhado

Temporizador de apresentações e perguntas, com controlo pelo computador e pelo telefone. Sem dependências de instalação: o servidor usa apenas os módulos incluídos no Node.js (versão 20 ou superior).

## Usar na mesma rede Wi-Fi

1. No computador, abra esta pasta e execute `npm start`.
2. O servidor mostra o endereço do computador e um ou mais endereços da rede, como `http://192.168.1.10:3000`.
3. Abra **o endereço da rede** no computador e no telefone. Evite `localhost` para partilhar, pois no telefone esse nome refere-se ao próprio telefone.
4. Clique em **Criar sessão** num dos dispositivos e depois em **Copiar ligação**.
5. Abra essa ligação no outro dispositivo, ou cole-a no campo de ligação e clique em **Entrar**.

Os controlos, tempos, lista, ordem e apresentador atual são partilhados. **Ir para Perguntas** inicia imediatamente o tempo das perguntas, mantendo a contagem a correr se já estava em execução. **Próximo Apresentador** também mantém esse estado de execução. Reiniciar volta à apresentação e deixa a contagem parada.

Mantenha o computador ligado, sem suspensão, e o servidor em execução. Se o Windows pedir autorização de rede para o Node.js, permita o acesso na rede privada usada pelos dispositivos. Algumas redes de convidados impedem comunicação entre dispositivos.

A ligação permite controlar a sessão: partilhe-a apenas com as pessoas que a vão operar. O som é uma preferência de cada dispositivo; interaja com a página para permitir áudio no navegador. Desative o som no telefone se pretender ouvir os alertas apenas no computador.

Durante uma interrupção de rede, a contagem continua a ser apresentada a partir da última hora de término recebida e os comandos ficam desativados. A reconexão recupera o estado do servidor. As sessões ficam na memória: reiniciar o servidor apaga-as. Sessões sem ligações são removidas após 24 horas sem atividade.

## Usar pela internet

O servidor está preparado para alojamento Node.js ou Docker, com a porta definida pela variável `PORT` (3000 por omissão). Existe um `Dockerfile` para esse efeito. Depois de alojado, abra o endereço HTTPS público nos dois dispositivos e partilhe a sessão da mesma forma. O alojamento deve permitir ligações HTTP persistentes (Server-Sent Events), sem buffering.

Use uma única instância do servidor, pois as sessões ficam na memória. A persistência entre reinícios e a utilização de várias instâncias exigiriam armazenamento partilhado adicional.

**Ainda não foi publicado um servidor público.** O GitHub Pages serve apenas ficheiros estáticos e não executa este servidor. A página continua a poder ser usada individualmente no GitHub Pages, mas a sincronização exige abrir o endereço do servidor Node.js.

## Verificação

Execute `npm test`. Os testes cobrem a mudança de fase em execução, a precisão ao regressar do segundo plano, a reordenação, a validação, dois clientes em tempo real e a reconexão.

## Tela de apresentação

Clique em **Modo apresentação** para mostrar apenas a fase, o apresentador e o tempo, preenchendo a janela. **Ecrã inteiro** também oculta a barra do navegador, quando suportado. Passe o rato no canto inferior direito para voltar aos controlos, ou use Escape.

Depois de criar uma sessão, **Copiar tela de apresentação** gera a ligação para o computador; **Copiar controlo** gera a ligação para gerir pelo telefone. O modo de visualização é independente em cada dispositivo.

Para publicar na Oracle Cloud com Docker e Caddy, consulte [o guia de publicação](deploy/README.md).
