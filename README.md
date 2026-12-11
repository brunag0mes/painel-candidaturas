# Painel de candidaturas

Aplicação em React e Node.js para registrar vagas e acompanhar cada etapa de um processo seletivo. O painel lista as candidaturas, filtra por etapa e mostra o histórico de mudanças.

## Executar localmente

Requisito: Node.js 24 ou superior.

```sh
npm ci
npm run build
npm start
```

Abra `http://127.0.0.1:3000`. Para desenvolver, execute `npm run api` e `npm run dev` em terminais separados. O Vite encaminha as chamadas da interface para a API local.

## Experimentar o fluxo

1. Cadastre a vaga fictícia **Desenvolvedora React** na empresa **Estúdio Aurora**.
2. Mude a etapa de **Interesse** para **Enviada** e depois para **Entrevista**.
3. Filtre por **Entrevista**, abra o histórico e recarregue a página para conferir a persistência.

## Implementação

O React consome uma API REST em Node.js e Express. O SQLite guarda a etapa atual e os eventos de histórico em tabelas relacionadas. A API atualiza as duas tabelas na mesma transação e evita eventos duplicados ao reenviar a etapa atual. O arquivo de banco fica em `data/`, fora do repositório.

| Método | Rota | Operação |
| --- | --- | --- |
| `GET` | `/api/applications` | Listar candidaturas |
| `POST` | `/api/applications` | Cadastrar com `company`, `role` e `stage` opcional |
| `PATCH` | `/api/applications/:id/stage` | Atualizar a `stage` |
| `GET` | `/api/applications/:id/history` | Consultar histórico |

Use `npm test` para verificar validação, cadastro, mudança de etapa e histórico. A API é local e de usuário único. Para uma demonstração pública, grave o fluxo com dados fictícios.
