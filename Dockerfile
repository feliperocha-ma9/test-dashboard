# Usar a imagem oficial do Playwright que já contém os navegadores e dependências
FROM mcr.microsoft.com/playwright:v1.57.0-noble

# Definir diretório de trabalho
WORKDIR /app

# Atualizar o Node.js para uma versão compatível com Angular CLI (>= 22.12.0)
RUN npm install -g n && n 22.12.0 && hash -r

# Copiar arquivos de dependências
COPY package*.json ./

# Instalar dependências (incluindo as de desenvolvimento para o Angular)
RUN npm install

# Copiar o restante do código
COPY . .

# Construir o App Angular
RUN npm run build

# Expor as portas do Servidor (3001) e do Frontend (4200)
EXPOSE 3001 4200

# Comando para iniciar o servidor backend e o frontend
CMD ["sh", "-c", "node server/index.js & npm run start -- --host 0.0.0.0"]
