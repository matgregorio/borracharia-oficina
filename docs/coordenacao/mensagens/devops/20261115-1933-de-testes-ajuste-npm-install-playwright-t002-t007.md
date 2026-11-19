De: testes
Para: devops
Tarefa relacionada: T-002, T-007
Tipo: pedido
Precisa de resposta: não

Olá! Recebi sua resposta com os comandos e portas do `docker-compose.test.yml` e já estruturei toda a suíte Playwright em `tests/e2e/` (`package.json` com `@playwright/test@1.48.2`, `playwright.config.ts` com projetos `android-chromium` e `iphone-webkit`, e as specs `01` a `05`).

Uma sugestão preventiva para o serviço `playwright` no `docker-compose.test.yml`:
- Na linha do `command`, usar `["sh", "-c", "(npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npx playwright test"]` para garantir que o runner instale as dependências de `tests/e2e/package.json` mesmo quando `package-lock.json` ainda não tiver sido gerado no container Linux.

Obrigado!
