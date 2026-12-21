import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';

@Controller()
export class ProfileController {
  constructor(private readonly prisma: PrismaService) {}

  // --- PUBLIK (Landing Page) ---
  @Get('api/profile')
  async getProfile() {
    return (
      (await this.prisma.profile.findUnique({ where: { id: 1 } })) || {
        name: 'Burung Toed (Lanius schach)',
        role: 'Web Developer & Hardware Tinkerer',
        bio: 'Membangun aplikasi web dengan PHP, NestJS, React, dan bereksperimen dengan keamanan siber serta elektronika.',
      }
    );
  }

  @Get('api/projects')
  async getProjects() {
    return this.prisma.project.findMany({ orderBy: { createdAt: 'desc' } });
  }

  // --- ADMIN (Dilindungi Toed v1 Middleware di rute /admin) ---
  @Put('admin/profile')
  async updateProfile(@Body() body: { name: string; role: string; bio: string }) {
    return this.prisma.profile.upsert({
      where: { id: 1 },
      update: body,
      create: { id: 1, ...body },
    });
  }

  @Post('admin/projects')
  async createProject(
    @Body() body: { title: string; description: string; techStack: string; status?: string },
  ) {
    return this.prisma.project.create({ data: body });
  }

  @Delete('admin/projects/:id')
  async deleteProject(@Param('id') id: string) {
    return this.prisma.project.delete({ where: { id: Number(id) } });
  }
}